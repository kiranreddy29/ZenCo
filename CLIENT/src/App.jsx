//Important Imports
import React, { Suspense, lazy } from 'react'
import { useEffect } from 'react'
import { useDispatch, useSelector } from "react-redux"
import { Route, Routes, useNavigate } from "react-router-dom"
import "./App.css"

//Components
import Navbar from './components/Common/Navbar'
import OpenRoute from "./components/core/Auth/OpenRoute"
import PrivateRoute from './components/core/Auth/PrivateRoute'
import { getUserDetails } from "./services/operations/profileAPI"
import { ACCOUNT_TYPE } from "./utils/constants"

//Pages (Lazy Loaded)
const Home = lazy(() => import("./pages/Home"))
const Login = lazy(() => import("./pages/Login"))
const Signup = lazy(() => import("./pages/Signup"))
const UpdatePassword = lazy(() => import('./pages/UpdatePassword'))
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'))
const ViewCourse = lazy(() => import("./pages/ViewCourse"))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const Catalog = lazy(() => import('./pages/Catalog'))
const CourseDetails = lazy(() => import('./pages/CourseDetails'))
const About = lazy(() => import('./pages/About'))
const Contact = lazy(() => import('./pages/Contact'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Error = lazy(() => import('./pages/Error'))

// Dashboard Components (Lazy Loaded)
const MyProfile = lazy(() => import('./components/core/Dashboard/MyProfile'))
const Settings = lazy(() => import('./components/core/Dashboard/Settings'))
const EnrolledCourses = lazy(() => import('./components/core/Dashboard/EnrolledCourses'))
const Cart = lazy(() => import('./components/core/Dashboard/Cart'))
const AddCourse = lazy(() => import('./components/core/Dashboard/AddCourse'))
const MyCourses = lazy(() => import('./components/core/Dashboard/MyCourses'))
const EditCourse = lazy(() => import('./components/core/Dashboard/EditCourse'))
const Instructor = lazy(() => import('./components/core/Dashboard/Instructor'))
const VideoDetails = lazy(() => import('./components/core/ViewCourse/VideoDetails'))

export const App = () => {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { user } = useSelector((state) => state.profile)

  useEffect(() => {
    if (localStorage.getItem("token")) {
      const token = JSON.parse(localStorage.getItem("token"))
      dispatch(getUserDetails(token, navigate))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (

   <div className="w-screen min-h-screen bg-richblack-900 flex flex-col font-inter">
    <Navbar/>
    <Suspense fallback={
      <div className="grid min-h-[calc(100vh-3.5rem)] place-items-center">
        <div className="spinner"></div>
      </div>
    }>
    <Routes>
      <Route path="/" element={<Home/>} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="courses/:courseId" element={<CourseDetails />} />
      <Route path="catalog/:catalogName" element={<Catalog />} />

       {/* Open Route - for Only Non Logged in User */}
       <Route
          path="login"
          element={
            <OpenRoute>
              <Login />
            </OpenRoute>
          }
        />

        <Route
          path="signup"
          element={
            <OpenRoute>
              <Signup />
            </OpenRoute>
          }
        />

        <Route
          path="forgot-password"
          element={
            <OpenRoute>
              <ForgotPassword/>
            </OpenRoute>
          }
        />

        <Route
          path="update-password/:id"
          element={
            <OpenRoute>
              <UpdatePassword/>
            </OpenRoute>
          }
        />

        <Route
          path="verify-email"
          element={
            <OpenRoute>
              <VerifyEmail/>
            </OpenRoute>
          }
        />

          {/* Private Route - for Only Logged in User */}
          <Route
          element={
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          }
          >

          {/* Route for all users */}
          <Route path="dashboard/my-profile" element={<MyProfile />} />
          <Route path="dashboard/Settings" element={<Settings />} />

          {/* Route only for Instructors */}
          {user?.accountType === ACCOUNT_TYPE.INSTRUCTOR && (
            <>
              <Route path="dashboard/instructor" element={<Instructor />} />
              <Route path="dashboard/my-courses" element={<MyCourses />} />
              <Route path="dashboard/add-course" element={<AddCourse />} />
              <Route
                path="dashboard/edit-course/:courseId"
                element={<EditCourse />}
              />
            </>
          )}

          {/* Route only for Students */}
          {user?.accountType === ACCOUNT_TYPE.STUDENT && (
            <>
              <Route
                path="dashboard/enrolled-courses"
                element={<EnrolledCourses />}
              />
              <Route path="/dashboard/cart" element={<Cart />} />
            </>
          )}
          <Route path="dashboard/settings" element={<Settings />} />
        </Route>

          {/* For the watching course lectures */}
          <Route
          element={
            <PrivateRoute>
              <ViewCourse />
            </PrivateRoute>
          }
         >
           {user?.accountType === ACCOUNT_TYPE.STUDENT && (
            <>
              <Route
                path="view-course/:courseId/section/:sectionId/sub-section/:subSectionId"
                element={<VideoDetails />}
              />
            </>
          )}
        </Route>

        {/* 404 Page */}
        <Route path="*" element={<Error/>}/>
    </Routes>
    </Suspense>
   </div>

  )
}

export default App;