import React, { useEffect, useState } from "react";
import axios from "axios";
import "./styles.css";

const API = axios.create({ baseURL: "http://localhost:5000" });

export default function App() {
  const [view, setView] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [userId, setUserId] = useState(localStorage.getItem("userId") || null);
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [msg, setMsg] = useState("");

  // background image url (public folder)
  const bgUrl = process.env.PUBLIC_URL + "/images/fruit-bg.jpg";

  useEffect(() => {
    loadProducts();
    if (userId) {
      loadCart(userId);
      setView("main");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  async function loadProducts() {
    try {
      const res = await API.get("/products");
      setProducts(res.data);
    } catch (err) {
      console.error("Failed to load products", err);
    }
  }

  async function loadCart(uid) {
    try {
      const res = await API.get("/cart", { params: { userId: uid } });
      setCart(res.data);
    } catch (err) {
      console.error("Failed to load cart", err);
      setCart([]);
    }
  }

  async function register() {
    setMsg("");
    if (!username || !password) {
      setMsg("Please enter username and password");
      return;
    }
    try {
      await API.post("/register", { username, password });
      setMsg("Registered successfully — please login");
    } catch (err) {
      setMsg(err.response?.data?.message || "Registration failed");
    }
  }

  async function login() {
    setMsg("");
    if (!username || !password) {
      setMsg("Please enter username and password");
      return;
    }
    try {
      const res = await API.post("/login", { username, password });
      setUserId(String(res.data.userId));
      localStorage.setItem("userId", String(res.data.userId));
      localStorage.setItem("username", res.data.username);
      setView("main");
      loadCart(res.data.userId);
      setMsg("");
    } catch (err) {
      setMsg(err.response?.data?.message || "Login failed");
    }
  }

  async function addToCart(productId) {
    console.log("DEBUG addToCart", { userId, productId });
    if (!userId) {
      alert("Please login first");
      return;
    }
    try {
      await API.post("/cart", { userId, productId });
      await loadCart(userId);
    } catch (err) {
      console.error("Add to cart failed", err);
      alert("Could not add to cart (see console).");
    }
  }

  async function removeFromCart(productId) {
    if (!userId) return;
    try {
      await API.post("/cart/remove", { userId, productId });
      loadCart(userId);
    } catch (err) {
      console.error("Remove from cart failed", err);
    }
  }

  function logout() {
    localStorage.removeItem("userId");
    localStorage.removeItem("username");
    setUserId(null);
    setCart([]);
    setUsername("");
    setPassword("");
    setView("login");
    setMsg("");
  }

  // --- UI ---
  if (view === "login") {
  return (
    <div
      className="app-bg"
      style={{
        backgroundImage: `url(${bgUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div className="login-card">
        <h1 className="login-title">🍎 Simple Fruit Cart</h1>
        <p className="login-sub">Sign in or create an account to start shopping!</p>

        <input
          className="input"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />

        <input
          className="input"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <div className="buttons">
          <button className="btn primary" onClick={login}>
            Login
          </button>
          <button className="btn" onClick={register}>
            Register
          </button>
        </div>

        {msg && <div className="msg">{msg}</div>}

        <p className="hint">
          Tip: register a username & password — your cart will be saved per user.
        </p>
      </div>
    </div>
  );
}


  // main view
  return (
    <div
      className="app-bg"
      style={{
        backgroundImage: `url(${bgUrl})`,
      }}
    >
      <div className="container">
        <header className="header">
          <div className="hero">
            <div className="brand-box centered">
              <h1 className="brand">🍃 Healthy Fruits 🍓</h1>
              <div className="slogan">“Fuel your day with nature’s sweetness 🌻”</div>
            </div>
          </div>

          <div className="user-actions">
            <div className="hello">Hi, {localStorage.getItem("username") || "Guest"}</div>
            <button className="btn small" onClick={logout}>
              Logout
            </button>
          </div>
        </header>

        <main>
          <section className="products-section">
            <h2>Products</h2>

            <div className="grid">
              {products.map((p) => (
                <div key={p.id} className="card-small">
                  <img
                    src={p.image_url || `/images/${p.name.toLowerCase()}.jpg`}
                    alt={p.name}
                    className="p-image"
                  />
                  <div>
                    <div className="p-name">{p.name}</div>
                    <div className="p-price">₹{p.price}</div>
                  </div>

                  <div style={{ width: "100%", display: "flex", justifyContent: "center" }}>
                    <button className="btn small primary" onClick={() => addToCart(p.id)}>
                      Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="cart-section">
          <h2>Your Cart</h2>

          {cart.length === 0 ? (
            <p className="muted">Cart is empty</p>
          ) : (
            <>
              <ul className="cart-list">
                {cart.map((ci) => (
                  <li key={ci.id} className="cart-item">
                    <div>
                      <strong>{ci.name}</strong>
                      <div className="muted">Qty: {ci.quantity} • Price: ₹{ci.price}</div>
                    </div>
                    <div>
                      <button
                        className="btn danger small"
                        onClick={() => removeFromCart(ci.product_id)}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Total Summary */}
              <div className="cart-total">
                {(() => {
                  const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);
                  const totalPrice = cart.reduce(
                    (sum, item) => sum + item.quantity * item.price,
                    0
                  );
                  return (
                    <div>
                      <strong>Total Items:</strong> {totalQty} &nbsp;|&nbsp;{" "}
                      <strong>Total Price:</strong> ₹{totalPrice.toFixed(2)}
                    </div>
                  );
                })()}
              </div>
            </>
          )}
        </section>

        </main>

        <footer className="footer">C.Narasimha</footer>
      </div>
    </div>
  );
}
