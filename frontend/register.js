
import { auth, db } from "./firebase.js";

import {
    sendSignInLinkToEmail,
    isSignInWithEmailLink,
    signInWithEmailLink,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    addDoc,
    collection,
    collectionGroup,
    getDocs,
    query,
    where,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


// ==========================================
// HTML ELEMENTS
// ==========================================

const registerForm = document.getElementById("registerForm");

const emailInput = document.getElementById("email");
const nameInput = document.getElementById("name");
const promoInput = document.getElementById("promoID");

const message = document.getElementById("message");
const submitBtn = document.getElementById("submitBtn");

const branchGroup = document.getElementById("branchGroup");
const branchSelect = document.getElementById("branchSelect");

const countdownContainer =
    document.getElementById("countdownContainer");

const countdownLabel =
    document.getElementById("countdownLabel");

const countdownTimer =
    document.getElementById("countdownTimer");

const countdownStatus =
    document.getElementById("countdownStatus");


// ==========================================
// VARIABLES
// ==========================================

let registrationSaved = false;

let selectedPromotion = null;
let promotionBranches = [];

let countdownInterval = null;
let registrationClosed = false;

const PENDING_REGISTRATION_KEY = "qlessPendingRegistration";


// ==========================================
// DISPLAY MESSAGES
// ==========================================

function showMessage(text, success = false) {

    message.hidden = false;
    message.textContent = text;

    message.style.color = success ? "green" : "red";

}


// ==========================================
// REGISTRATION COUNTDOWN
// ==========================================

function startCountdown(deadlineValue) {

    if (countdownInterval) {
        clearInterval(countdownInterval);
    }

    const deadline = new Date(deadlineValue);

    countdownContainer.hidden = false;

    function updateCountdown() {

        const remaining = deadline.getTime() - Date.now();

        if (remaining <= 0) {

            clearInterval(countdownInterval);

            registrationClosed = true;

            countdownLabel.textContent = "Registration status";

            countdownTimer.textContent = "00:00:00";

            countdownStatus.textContent = "Registration Closed";

            countdownStatus.style.color = "red";

            submitBtn.disabled = true;
            submitBtn.textContent = "Registration Closed";

            showMessage(
                "Registration for this promotion has closed."
            );

            return;

        }

        const days = Math.floor(
            remaining / (1000 * 60 * 60 * 24)
        );

        const hours = Math.floor(
            (remaining / (1000 * 60 * 60)) % 24
        );

        const minutes = Math.floor(
            (remaining / (1000 * 60)) % 60
        );

        const seconds = Math.floor(
            (remaining / 1000) % 60
        );

        const time =
            String(hours).padStart(2, "0") + ":" +
            String(minutes).padStart(2, "0") + ":" +
            String(seconds).padStart(2, "0");

        countdownTimer.textContent =
            days > 0 ? days + "d " + time : time;

        countdownLabel.textContent =
            "Registration closes in:";

        countdownStatus.textContent =
            "Complete your registration before time runs out.";

        countdownStatus.style.color = "green";

    }

    registrationClosed = false;

    updateCountdown();

    countdownInterval = setInterval(updateCountdown, 1000);

}


// ==========================================
// SEND PASSWORDLESS EMAIL LINK
// ==========================================

async function sendEmailLink() {

    try {

        const email = emailInput.value.trim().toLowerCase();

        const fullName = nameInput.value.trim();

        const promoID = promoInput.value.trim().toUpperCase();

        if (!fullName) {
            showMessage("Please enter your full name.");
            return;
        }

        if (!emailInput.checkValidity() || !email) {
            showMessage("Please enter a valid email address.");
            return;
        }

        if (!promoID) {
            showMessage("Please enter your Promo ID.");
            return;
        }


        // SAVE DETAILS BEFORE LEAVING THE PAGE

        const pendingData = {
            fullName: fullName,
            email: email,
            promoID: promoID
        };

        localStorage.setItem(
            PENDING_REGISTRATION_KEY,
            JSON.stringify(pendingData)
        );


        submitBtn.disabled = true;
        submitBtn.textContent = "Sending Email Link...";


        // EMAIL LINK SETTINGS

        const actionCodeSettings = {

            url:
                window.location.origin +
                window.location.pathname,

            handleCodeInApp: true

        };

        localStorage.setItem("qlessEmailForSignIn", email);

        await sendSignInLinkToEmail(
            auth,
            email,
            actionCodeSettings
        );


        showMessage(
            "A sign-in link has been sent to " +
            email +
            ". Open your email and click the link to continue.",
            true
        );

        submitBtn.textContent = "Email Link Sent";


    } catch (error) {

        console.error("Email link error:", error);

        showMessage(
            "Could not send the email link: " + error.message
        );

        submitBtn.disabled = false;
        submitBtn.textContent = "Register";

    }

}


// ==========================================
// LOAD PROMOTION BRANCHES
// ==========================================

async function loadPromotionBranches() {

    try {

        branchSelect.innerHTML =
            '<option value="">Select a branch</option>';

        branchSelect.required = false;

        promotionBranches = [];

        if (
            !selectedPromotion ||
            !selectedPromotion.branchIds ||
            selectedPromotion.branchIds.length === 0
        ) {

            branchGroup.hidden = true;

            showMessage(
                "No branches are available for this promotion."
            );

            return false;

        }


        const branchesRef = collection(
            db,
            "sellers",
            selectedPromotion.sellerId,
            "branches"
        );

        const branchesSnap = await getDocs(branchesRef);

        branchesSnap.forEach(function(branchDoc) {

            if (selectedPromotion.branchIds.includes(branchDoc.id)) {

                const branch = branchDoc.data();

                promotionBranches.push({

                    id: branchDoc.id,
                    branchName: branch.branchName,
                    branchAddress: branch.branchAddress

                });

                const option = document.createElement("option");

                option.value = branchDoc.id;

                option.textContent =
                    branch.branchName + " - " + branch.branchAddress;

                branchSelect.appendChild(option);

            }

        });


        if (promotionBranches.length === 0) {

            branchGroup.hidden = true;

            showMessage(
                "No participating branches were found."
            );

            return false;

        }

        branchGroup.hidden = false;

        branchSelect.required = true;

        return true;


    } catch (error) {

        console.error("Branch loading error:", error);

        branchGroup.hidden = true;

        showMessage(
            "Could not load participating branches: " + error.message
        );

        return false;

    }

}


// ==========================================
// LOOK UP PROMO ID
// ==========================================

async function lookupPromotion() {

    try {

        const promoID = promoInput.value.trim().toUpperCase();

        if (!promoID) {

            showMessage("Please enter your Promo ID.");

            return false;

        }


        const promotionsQuery = query(
            collectionGroup(db, "promotions"),
            where("promoID", "==", promoID)
        );

        const promotionsSnap = await getDocs(promotionsQuery);


        if (promotionsSnap.empty) {

            selectedPromotion = null;

            branchGroup.hidden = true;
            countdownContainer.hidden = true;

            showMessage(
                "This Promo ID does not exist. Please check the code."
            );

            return false;

        }


        // PROMO IDS MUST BE UNIQUE

        if (promotionsSnap.size > 1) {

            selectedPromotion = null;

            branchGroup.hidden = true;
            countdownContainer.hidden = true;

            showMessage(
                "This Promo ID is duplicated. Please contact the organiser."
            );

            return false;

        }


        const promotionDoc = promotionsSnap.docs[0];

        const promotion = promotionDoc.data();


        const deadline = new Date(
            promotion.registrationDeadline
        );

        if (Number.isNaN(deadline.getTime())) {

            selectedPromotion = null;

            showMessage(
                "This promotion has an invalid registration deadline."
            );

            return false;

        }


        selectedPromotion = {

            promotionId: promotionDoc.id,

            sellerId: promotionDoc.ref.parent.parent.id,

            promoID: promotion.promoID,

            registrationDeadline:
                promotion.registrationDeadline,

            startingTime: promotion.startingTime,

            branchIds: promotion.branchIds || []

        };


        // START COUNTDOWN

        startCountdown(promotion.registrationDeadline);


        if (deadline.getTime() <= Date.now()) {

            showMessage(
                "Registration for this promotion has closed."
            );

            return false;

        }


        // LOAD PARTICIPATING BRANCHES

        const branchesLoaded = await loadPromotionBranches();

        if (!branchesLoaded) {
            return false;
        }


        showMessage(
            "Valid Promo ID! Select your preferred branch.",
            true
        );

        return true;


    } catch (error) {

        console.error("Promo lookup error:", error);

        selectedPromotion = null;

        branchGroup.hidden = true;

        showMessage(
            "Could not check Promo ID. Please try again. " +
            error.message
        );

        return false;

    }

}


// ==========================================
// COMPLETE REGISTRATION AFTER EMAIL SIGN-IN
// ==========================================

async function restoreRegistration(user) {

    try {

        const savedData = localStorage.getItem(
            PENDING_REGISTRATION_KEY
        );

        if (!savedData) {

            showMessage(
                "Your email is verified. Please enter your registration details to continue."
            );

            return;

        }


        const pending = JSON.parse(savedData);


        // CHECK VERIFIED EMAIL

        if (!user.emailVerified) {

            showMessage(
                "Please verify your email before registering."
            );

            return;

        }


        if (
            user.email.toLowerCase() !==
            pending.email.toLowerCase()
        ) {

            showMessage(
                "The signed-in email does not match your registration email."
            );

            return;

        }


        // RESTORE CUSTOMER DETAILS

        emailInput.value = user.email;

        emailInput.readOnly = true;

        nameInput.value = pending.fullName;

        promoInput.value = pending.promoID;

        nameInput.readOnly = true;
        promoInput.readOnly = true;


        showMessage(
            "Email verified successfully! Checking your promotion...",
            true
        );


        // CHECK PROMOTION AND LOAD BRANCHES

        const valid = await lookupPromotion();

        if (!valid) {
            return;
        }


        submitBtn.disabled = false;

        submitBtn.textContent = "Complete Registration";


    } catch (error) {

        console.error("Registration restoration error:", error);

        showMessage(
            "Could not continue registration: " + error.message
        );

    }

}


// ==========================================
// SAVE CUSTOMER REGISTRATION
// ==========================================

async function saveRegistration() {

    try {

        const customer = auth.currentUser;

        if (!customer || !customer.emailVerified) {

            showMessage(
                "Please verify your email before registering."
            );

            return;

        }


        const fullName = nameInput.value.trim();

        const email = customer.email.toLowerCase();

        const promoID = promoInput.value.trim().toUpperCase();


        if (!fullName) {

            showMessage("Please enter your full name.");

            return;

        }


        if (!branchSelect.value) {

            showMessage("Please select your preferred branch.");

            return;

        }


        if (registrationClosed) {

            showMessage(
                "Registration for this promotion has closed."
            );

            return;

        }


        if (
            !selectedPromotion ||
            selectedPromotion.promoID !== promoID
        ) {

            const valid = await lookupPromotion();

            if (!valid) {

                submitBtn.disabled = true;

                return;

            }

        }


        // CHECK DEADLINE AGAIN BEFORE SAVING

        if (
            new Date(
                selectedPromotion.registrationDeadline
            ).getTime() <= Date.now()
        ) {

            registrationClosed = true;

            startCountdown(
                selectedPromotion.registrationDeadline
            );

            return;

        }


        const registrationData = {

            customerId: customer.uid,

            fullName: fullName,

            email: email,

            promoID: selectedPromotion.promoID,

            promotionId: selectedPromotion.promotionId,

            sellerId: selectedPromotion.sellerId,

            branchId: branchSelect.value,

            status: "registered",

            registeredAt: serverTimestamp()

        };


        submitBtn.disabled = true;

        submitBtn.textContent = "Saving Registration...";


        const documentReference = await addDoc(
            collection(db, "registrations"),
            registrationData
        );


        registrationSaved = true;


        localStorage.removeItem(
            PENDING_REGISTRATION_KEY
        );


        showMessage(
            "Registration completed successfully!",
            true
        );


        console.log(
            "Registration ID:",
            documentReference.id
        );

        console.log(
            "Customer UID:",
            customer.uid
        );


        submitBtn.textContent = "Registration Completed";


    } catch (error) {

        console.error("Registration error:", error);

        showMessage(
            "Could not save registration: " + error.message
        );

        submitBtn.disabled = false;

        submitBtn.textContent = "Complete Registration";

    }

}


// ==========================================
// MAIN REGISTRATION BUTTON
// ==========================================

registerForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    if (registrationSaved) {
        return;
    }

    const enteredEmail =
        emailInput.value.trim().toLowerCase();

    const currentUser = auth.currentUser;

    // SEND EMAIL LINK IF CUSTOMER IS NOT SIGNED IN
    // OR THE SIGNED-IN EMAIL IS DIFFERENT

    if (
        !currentUser ||
        !currentUser.email ||
        currentUser.email.toLowerCase() !== enteredEmail
    ) {

        await sendEmailLink();

        return;

    }

    // CUSTOMER IS SIGNED IN AND VERIFIED

    if (!currentUser.emailVerified) {

        showMessage(
            "Please verify your email before continuing."
        );

        return;

    }

    await saveRegistration();

});


// ==========================================
// HANDLE EMAIL LINK SIGN-IN
// ==========================================

async function handleEmailLink() {

    if (!isSignInWithEmailLink(auth, window.location.href)) {
        return false;
    }

    try {

        let email = localStorage.getItem(
            "qlessEmailForSignIn"
        );


        // ASK FOR EMAIL IF LINK WAS OPENED ON ANOTHER DEVICE

        if (!email) {

            email = window.prompt(
                "Please enter the email address where you received the sign-in link:"
            );

        }


        if (!email) {

            showMessage(
                "Email address is required to complete sign-in."
            );

            return true;

        }


        const result = await signInWithEmailLink(
            auth,
            email.trim().toLowerCase(),
            window.location.href
        );


        localStorage.removeItem("qlessEmailForSignIn");


        // REMOVE EMAIL LINK PARAMETERS FROM ADDRESS

        window.history.replaceState(
            {},
            document.title,
            window.location.pathname
        );


        await restoreRegistration(result.user);

        return true;


    } catch (error) {

        console.error("Email sign-in error:", error);

        showMessage(
            "Could not verify your email link: " + error.message
        );

        return true;

    }

}


// ==========================================
// SAVE EMAIL BEFORE SENDING LINK
// ==========================================

const originalSendEmailLink = sendEmailLink;


// ==========================================
// INITIALIZE CUSTOMER REGISTRATION
// ==========================================

async function initializeRegistration() {

    const emailLinkHandled = await handleEmailLink();

    if (emailLinkHandled) {
        return;
    }


    onAuthStateChanged(auth, async function(user) {

        if (user && user.emailVerified) {

            await restoreRegistration(user);

        }

    });

}


// ==========================================
// START
// ==========================================

initializeRegistration();
