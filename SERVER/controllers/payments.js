const { instance } = require('../config/razorpay');
const Course = require('../models/Course');
const crypto = require('crypto');
const User = require('../models/User');
const mongoose = require('mongoose');
const mailSender = require('../utils/mailSender');
const { courseEnrollmentEmail } = require('../mail/templates/courseEnrollmentEmail');
const { paymentSuccessEmail } = require('../mail/templates/paymentSuccessEmail');
const CourseProgress = require('../models/CourseProgress');

exports.capturePayment = async (req, res, next) => {
  const { courses } = req.body;
  console.log('Received request for capturePayment:', req.body);
  const userId = req.user.id;

  if (!courses || courses.length === 0) {
    console.log('No courses provided');
    return res.status(400).json({ success: false, message: 'Please Provide Course ID' });
  }

  let total_amount = 0;

  try {
    for (const course_id of courses) {
      console.log('Processing course ID:', course_id);
      const course = await Course.findById(course_id);
      if (!course) {
        console.log('Course not found:', course_id);
        return res.status(404).json({ success: false, message: 'Could not find the Course' });
      }
      const uid = new mongoose.Types.ObjectId(userId);
      if (course.studentsEnrolled && course.studentsEnrolled.includes(uid)) {
        console.log('Student already enrolled:', userId);
        return res.status(400).json({ success: false, message: 'Student is already Enrolled' });
      }
      total_amount += course.price;
      console.log('Current total amount:', total_amount);
    }

    const options = {
      amount: total_amount * 100,
      currency: 'INR',
      receipt: `receipt_${Math.random().toString(36).substring(7)}`,
      notes: {
        userId,
        courses: JSON.stringify(courses),
      }
    };

    console.log('Creating payment order with options:', options);
    const paymentResponse = await instance.orders.create(options);
    console.log('Payment Response:', paymentResponse);

    res.json({
      success: true,
      data: paymentResponse,
    });
  } catch (error) {
    next(error);
  }
};

exports.verifySignature = async (req, res, next) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, courses } = req.body;
  console.log('Received request for verifySignature:', req.body);

  if (!req.user) {
    console.log('User information is missing');
    return res.status(400).json({ success: false, message: 'User information is missing' });
  }

  const userId = req.user.id;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !courses || !userId) {
    console.log('Missing required parameters');
    return res.status(400).json({ success: false, message: 'Payment Failed' });
  }

  const body = `${razorpay_order_id}|${razorpay_payment_id}`;
  console.log('Body for HMAC:', body);

  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_SECRET)
    .update(body)
    .digest('hex');

  console.log('Expected Signature:', expectedSignature);
  console.log('Received Signature:', razorpay_signature);

  if (expectedSignature === razorpay_signature) {
    try {
      console.log('Signature verified, enrolling students...');
      await enrollStudents(courses, userId);
      return res.status(200).json({ success: true, message: 'Payment Verified' });
    } catch (error) {
      next(error);
    }
  } else {
    console.log('Signature mismatch');
    return res.status(400).json({ success: false, message: 'Payment Failed' });
  }
};

exports.sendPaymentSuccessEmail = async (req, res, next) => {
  const { orderId, paymentId, amount } = req.body;
  console.log('Received request for sendPaymentSuccessEmail:', req.body);
  const userId = req.user.id;

  if (!orderId || !paymentId || !amount || !userId) {
    console.log('Missing required details');
    return res.status(400).json({ success: false, message: 'Please provide all the details' });
  }

  try {
    console.log('Finding enrolled student with ID:', userId);
    const enrolledStudent = await User.findById(userId);
    await mailSender(
      enrolledStudent.email,
      `Payment Received`,
      paymentSuccessEmail(
        `${enrolledStudent.firstName} ${enrolledStudent.lastName}`,
        amount / 100,
        orderId,
        paymentId
      )
    );
    console.log('Payment success email sent to:', enrolledStudent.email);
    res.json({ success: true, message: 'Payment success email sent' });
  } catch (error) {
    next(error);
  }
};

exports.handleWebhook = async (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = req.headers['x-razorpay-signature'];

  const shasum = crypto.createHmac('sha256', webhookSecret);
  shasum.update(JSON.stringify(req.body));
  const digest = shasum.digest('hex');

  if (signature === digest) {
    console.log('Webhook signature verified');
    const event = req.body.event;

    if (event === 'payment.captured') {
      const { notes } = req.body.payload.payment.entity;
      const courses = JSON.parse(notes.courses);
      const userId = notes.userId;

      try {
        await enrollStudents(courses, userId);
        console.log('Webhook Enrollment Successful');
      } catch (error) {
        console.error('Webhook enrollment failed:', error);
        return res.status(500).json({ success: false, message: 'Internal Server Error' });
      }
    }
    return res.status(200).send('OK');
  } else {
    console.log('Webhook signature mismatch');
    return res.status(400).send('Invalid signature');
  }
};

const enrollStudents = async (courses, userId) => {
  if (!courses || !userId) {
    throw new Error('Please Provide Course ID and User ID');
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    for (const courseId of courses) {
      console.log('Enrolling user in course:', courseId);
      const enrolledCourse = await Course.findOneAndUpdate(
        { _id: courseId },
        { $push: { studentsEnrolled: userId } },
        { new: true, session }
      );

      if (!enrolledCourse) {
        throw new Error('Course not found: ' + courseId);
      }

      console.log('Creating course progress for user:', userId);
      const courseProgress = await CourseProgress.create([{
        courseID: courseId,
        userId: userId,
        completedVideos: [],
      }], { session });

      console.log('Updating user with enrolled course and progress:', userId);
      const enrolledStudent = await User.findByIdAndUpdate(
        userId,
        {
          $push: {
            courses: courseId,
            courseProgress: courseProgress[0]._id,
          },
        },
        { new: true, session }
      );

      if (!enrolledStudent) {
        throw new Error('User not found: ' + userId);
      }

      console.log('Sending enrollment email to:', enrolledStudent.email);
      await mailSender(
        enrolledStudent.email,
        `Successfully Enrolled into ${enrolledCourse.courseName}`,
        courseEnrollmentEmail(
          enrolledCourse.courseName,
          `${enrolledStudent.firstName} ${enrolledStudent.lastName}`
        )
      );
    }

    await session.commitTransaction();
    session.endSession();
    console.log('Students enrolled successfully');
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error('Error in enrollStudents:', error);
    throw error;
  }
};
