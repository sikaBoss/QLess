
import { auth, db } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    updateProfile
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    doc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const form = document.getElementById("sellerRegisterForm");
const message = document.getElementById("registerMessage");
const registerBtn = document.getElementById("registerBtn");

form.addEventListener("submit", async function(event) {

    event.preventDefault();

    const name = document.getElementById("sellerName").value.trim();
    const business = document.getElementById("businessName").value.trim();
    const email = document.getElementById("sellerEmail").value.trim();
    const password = document.getElementById("sellerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (password !== confirmPassword) {
        message.textContent = "Passwords do not match.";
        message.style.color = "red";
        return;
    }

    try {

        registerBtn.disabled = true;
        registerBtn.textContent = "Creating Account...";

        const result = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );

        await updateProfile(result.user, {
            displayName: name
        });

        // Save seller profile in Firestore
        await setDoc(doc(db, "sellers", result.user.uid), {

            ownerId: result.user.uid,
            fullName: name,
            businessName: business,
            email: email,
            role: "seller",
            createdAt: serverTimestamp()

        });

        message.textContent = "Seller account created successfully!";
        message.style.color = "green";

        console.log("Seller profile saved:", result.user.uid);

    } catch (error) {

        console.error(error);

        message.textContent = error.message;
        message.style.color = "red";

    } finally {

        registerBtn.disabled = false;
        registerBtn.textContent = "Create Account";

    }

});
