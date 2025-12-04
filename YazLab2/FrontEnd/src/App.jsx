import { Routes, Route } from "react-router-dom"; 
import Login from "./Login-Register/Login";
import Register from "./Login-Register/Register";
import ForgotPassword from "./Login-Register/forgot_password";
import ForgotPasswordReset from "./Login-Register/forgot_password_reset";
import Home from "./Home/Home";
import Profile from "./Profile/Profile";
import MovieDetail from "./Movie/MovieDetail";
import BookDetail from "./Book/BookDetail";
import AnimeDetail from "./Anime/AnimeDetail";
import UserProfile from "./Profile/UserProfile";
import ListPage from "./Lists/ListPage"; // yeni
import FollowersPage from "./Profile/FollowersPage"; // yeni

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot_password" element={<ForgotPassword />} />
      <Route path="/forgot-password/reset" element={<ForgotPasswordReset />} />
      <Route path="/home" element={<Home />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/user/:email" element={<UserProfile />} />
      <Route path="/user/:email/:listType" element={<FollowersPage />} />
      <Route path="/movie/:id" element={<MovieDetail />} />
      <Route path="/book/:id" element={<BookDetail />} />
      <Route path="/anime/:id" element={<AnimeDetail />} />
      <Route path="/lists/:id" element={<ListPage />} /> {/* yeni */}
    </Routes>
  );
}

export default App;