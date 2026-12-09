
import { auth } from "./firebase.js";

import {
    signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

const form = document.getElementById("sellerLoginForm");
const message = document.getElementById("loginMessage");
const loginBtn = document.getElementById("loginBtn");

form.addEventListener("submit", async function(event) {
    event.preventDefault();
    const email = document.getElementById("sellerEmail").value.trim();
    const password = document.getElementById("sellerPassword").value;

    try {
        loginBtn.disabled = true;
        loginBtn.textContent = "Signing In..."
        await signInWithEmailAndPassword(auth, email, password);
        message.textContent = "Login successful!";
        message.style.color = "green";
        window.location.href = "seller.html";
    } catch (error) {
        console.error(error);
        message.textContent = "Invalid email or password.";
        message.style.color = "red";
    } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = "Sign In";
    }
});
