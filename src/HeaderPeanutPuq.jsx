import React from "react";
import logo from "./peanut-logo.png";

export default function HeaderPeanutPuq() {
  return (
    <div className="app-header" style={{ marginBottom: "1.5rem" }}>
      <img src={logo} alt="PeanutPuq" className="app-logo" />
      <h1>Panel PeanutPuq</h1>
    </div>
  );
}


