import { Routes, Route } from "react-router-dom"; 
import Login from "./Login-Register/Login";
import Register from "./Login-Register/Register";
import ForgotPassword from "./Login-Register/forgot_password";
import ForgotPasswordReset from "./Login-Register/forgot_password_reset";
import Home from "./Home/Home";
import Profile from "./Profile/Profile";
import MovieDetail from "./Movie/MovieDetail"; // yeni

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot_password" element={<ForgotPassword />} />
      <Route path="/forgot-password/reset" element={<ForgotPasswordReset />} />
      <Route path="/home" element={<Home />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/movie/:id" element={<MovieDetail />} /> {/* yeni detay rotasý */}
    </Routes>
  );
}

export default App;