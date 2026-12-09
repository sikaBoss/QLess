
import { auth, db } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const staffLoginForm = document.getElementById("staffLoginForm");
const staffEmail = document.getElementById("staffEmail");
const staffPassword = document.getElementById("staffPassword");
const loginBtn = document.getElementById("loginBtn");
const loginMessage = document.getElementById("loginMessage");

staffLoginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const email = staffEmail.value.trim();
    const password = staffPassword.value;

    loginBtn.disabled = true;
    loginMessage.textContent = "Signing in...";

    try {

        // Sign in using the main Firebase authentication
        const result = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        const user = result.user;

        // Check whether this account has a staff profile
        const staffRef = doc(
            db,
            "staffProfiles",
            user.uid
        );

        const staffSnap = await getDoc(staffRef);

        if (!staffSnap.exists()) {

            await signOut(auth);

            throw new Error(
                "This account is not registered as QLess staff."
            );
        }

        const staffData = staffSnap.data();

        if (staffData.role !== "staff") {

            await signOut(auth);

            throw new Error(
                "You do not have permission to access the staff dashboard."
            );
        }

        // Login successful
        loginMessage.style.color = "green";
        loginMessage.textContent = "Login successful!";

        window.location.href = "staff-dashboard.html";

    } catch (error) {

        console.error("Staff login error:", error);

        loginMessage.style.color = "red";

        if (error.code === "auth/invalid-credential") {
            loginMessage.textContent =
                "Incorrect email or password.";
        } else {
            loginMessage.textContent = error.message;
        }

    } finally {

        loginBtn.disabled = false;

    }

});
