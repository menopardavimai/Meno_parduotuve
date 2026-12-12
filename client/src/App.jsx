import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import Header from "./components/Header";
import Menininkai from "./pages/Menininkai";
import Footer from "./components/Footer";
import MenininkuDarbai from "./pages/MenininkuDarbai";
import DarboInfo from "./pages/DarboInfo";
import MenininkasInfo from "./pages/Menininkas_info";
import Login from "./components/Login";
import Register from "./components/Register";
import Profilis from "./pages/Profilis";
import AddProduct from "./pages/AddProduct";
import Isigyti from "./pages/Isigyti";
import Taisykles from "./pages/Taisykles";
import AtstatytiSlaptazodi from "./pages/AtstatytiSlaptazodi";
import AdminGincai from "./pages/AdminGincai";
import AdminPanel from "./pages/AdminPanel";
import "./App.css";

const ProtectedRoute = ({ user, children }) => {
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

const readStoredUser = () => {
  try {
    const savedUser = localStorage.getItem("user");
    return savedUser ? JSON.parse(savedUser) : null;
  } catch {
    return null;
  }
};

const App = () => {
  const [user, setUser] = useState(readStoredUser);

  useEffect(() => {
    const syncUser = () => {
      setUser(readStoredUser());
    };

    window.addEventListener("storage", syncUser);
    window.addEventListener("authChange", syncUser);

    return () => {
      window.removeEventListener("storage", syncUser);
      window.removeEventListener("authChange", syncUser);
    };
  }, []);

  return (
    <BrowserRouter>
      <div className="app-wrapper">
        <Header user={user} setUser={setUser} />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/menininkai" element={<Menininkai />} />
            <Route path="/menininkai/:id" element={<MenininkasInfo />} />
            <Route path="/menininku-darbai" element={<MenininkuDarbai />} />
            <Route path="/menininku-darbai/:id" element={<DarboInfo />} />
            <Route path="/login" element={<Login setUser={setUser} />} />
            <Route path="/admin" element={<AdminPanel />} />
            <Route path="/prisijungti" element={<Login setUser={setUser} />} />
            <Route
              path="/atstatyti-slaptazodi"
              element={<AtstatytiSlaptazodi />}
            />
            <Route path="/register" element={<Register />} />
            <Route path="/taisykles" element={<Taisykles />} />
            <Route
              path="/profilis"
              element={
                <ProtectedRoute user={user}>
                  <Profilis user={user} setUser={setUser} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ikelti-preke"
              element={
                <ProtectedRoute user={user}>
                  <AddProduct user={user} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ikelti-kurini"
              element={
                <ProtectedRoute user={user}>
                  <AddProduct user={user} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute user={user}>
                  <AdminGincai />
                </ProtectedRoute>
              }
            />
            <Route path="/isigyti" element={<Isigyti />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
};

export default App;
