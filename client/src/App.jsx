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
import "./App.css";

const ProtectedRoute = ({ user, children }) => {
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

const App = () => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handleStorageChange = () => {
      const savedUser = localStorage.getItem("user");
      setUser(savedUser ? JSON.parse(savedUser) : null);
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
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
            <Route path="/register" element={<Register />} />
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
            <Route path="/isigyti" element={<Isigyti />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
};

export default App;
