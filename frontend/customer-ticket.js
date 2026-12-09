
import { auth, db } from "./firebase.js";

import {
    sendSignInLinkToEmail,
    isSignInWithEmailLink,
    signInWithEmailLink,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    collection,
    query,
    where,
    getDocs,
    doc,
    getDoc,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


// ==========================================
// HTML ELEMENTS
// ==========================================

const lookupForm = document.getElementById("ticketLookupForm");

const emailInput = document.getElementById("email");
const promoInput = document.getElementById("promoID");

const lookupBtn = document.getElementById("lookupBtn");

const loadingMessage = document.getElementById("loadingMessage");
const errorMessage = document.getElementById("errorMessage");
const ticketCard = document.getElementById("ticketCard");

const logoutBtn = document.getElementById("logoutBtn");


// ==========================================
// VARIABLES
// ==========================================

let verifiedCustomer = null;
let unsubscribeTicket = null;

const EMAIL_KEY = "qlessTicketEmail";
const PROMO_KEY = "qlessTicketPromo";


// ==========================================
// SHOW ERROR
// ==========================================

function showError(message) {

    loadingMessage.hidden = true;
    ticketCard.hidden = true;
    errorMessage.hidden = false;

    errorMessage.textContent = message;

}


// ==========================================
// FORMAT DATE AND TIME
// ==========================================

function formatTime(value) {

    if (!value) return "Not available";

    let date;

    if (typeof value.toDate === "function") {
        date = value.toDate();
    } else {
        date = new Date(value);
    }

    if (isNaN(date.getTime())) {
        return "Not available";
    }

    return date.toLocaleTimeString("en-GH", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    });

}


// ==========================================
// GENERATE CUSTOMER TICKET QR CODE
// ==========================================

function generateTicketQR(ticket, registration) {

    const qrContainer = document.getElementById("ticketQrCode");

    // Clear any previous QR code
    qrContainer.innerHTML = "";

    // Check whether the QR library loaded
    if (typeof QRCode === "undefined") {

        console.error("QR Code library was not loaded.");

        qrContainer.textContent =
            "QR code could not be generated.";

        return;

    }

    // Information encoded inside the QR code
    const qrData = {

        type: "QLessTicket",

        ticketId: ticket.id,

        ticketNumber: ticket.ticketNumber || ticket.id,

        sellerId: registration.sellerId,

        promotionId: registration.promotionId,

        promoID: registration.promoID,

        branchId: ticket.branchId || registration.branchId,

        customerId: ticket.customerId

    };

    // Generate QR code
    new QRCode(qrContainer, {

        text: JSON.stringify(qrData),

        width: 200,

        height: 200,

        colorDark: "#000000",

        colorLight: "#ffffff",

        correctLevel: QRCode.CorrectLevel.H

    });

}



// ==========================================
// SEND PASSWORDLESS EMAIL LINK
// ==========================================

async function sendEmailLink() {

    try {

        const email = emailInput.value.trim().toLowerCase();

        const promoID = promoInput.value.trim().toUpperCase();

        if (!emailInput.checkValidity() || !email) {

            showError("Please enter a valid email address.");

            return;

        }

        if (!promoID) {

            showError("Please enter your Promo ID.");

            return;

        }


        // SAVE DETAILS BEFORE LEAVING THE PAGE

        localStorage.setItem(EMAIL_KEY, email);
        localStorage.setItem(PROMO_KEY, promoID);


        lookupBtn.disabled = true;
        lookupBtn.textContent = "Sending Email Link...";

        loadingMessage.hidden = false;
        errorMessage.hidden = true;

        loadingMessage.textContent = "Sending sign-in link...";


        const actionCodeSettings = {

            url:
                window.location.origin +
                window.location.pathname,

            handleCodeInApp: true

        };


        await sendSignInLinkToEmail(
            auth,
            email,
            actionCodeSettings
        );


        loadingMessage.hidden = true;

        errorMessage.hidden = false;

        errorMessage.style.color = "green";

        errorMessage.textContent =
            "A sign-in link has been sent to " +
            email +
            ". Open your email and click the link to retrieve your ticket.";


        lookupBtn.textContent = "Email Link Sent";


    } catch (error) {

        console.error("Email link error:", error);

        showError(
            "Could not send email link: " + error.message
        );

        lookupBtn.disabled = false;
        lookupBtn.textContent = "Find My Ticket";

    }

}


// ==========================================
// FIND CUSTOMER REGISTRATION
// ==========================================

async function findCustomerRegistration(customer) {

    try {

        loadingMessage.hidden = false;

        loadingMessage.textContent =
            "Finding your registration...";

        errorMessage.hidden = true;
        ticketCard.hidden = true;


        const promoID =
            promoInput.value.trim().toUpperCase();


        if (!promoID) {

            showError("Please enter your Promo ID.");

            return;

        }


        // FIND REGISTRATION USING AUTHENTICATED UID
        // AND PROMO ID

        const registrationQuery = query(

            collection(db, "registrations"),

            where("customerId", "==", customer.uid),

            where("promoID", "==", promoID)

        );


        const registrationSnapshot =
            await getDocs(registrationQuery);


        if (registrationSnapshot.empty) {

            showError(
                "No registration was found for this email and Promo ID."
            );

            return;

        }


        const registration =
            registrationSnapshot.docs[0].data();


        // LOAD CUSTOMER TICKET

        loadCustomerTicket(registration, customer.uid);


    } catch (error) {

        console.error("Registration lookup error:", error);

        showError(
            "Could not retrieve your registration: " +
            error.message
        );

    }

}


// ==========================================
// LOAD CUSTOMER TICKET IN REAL TIME
// ==========================================

function loadCustomerTicket(registration, customerId) {

    const ticketsQuery = query(

        collection(
            db,
            "sellers",
            registration.sellerId,
            "promotions",
            registration.promotionId,
            "tickets"
        ),

        where("customerId", "==", customerId)

    );


    if (unsubscribeTicket) {

        unsubscribeTicket();

    }


    unsubscribeTicket = onSnapshot(

        ticketsQuery,

        async function(ticketSnapshot) {

            try {

                if (ticketSnapshot.empty) {

                    loadingMessage.hidden = false;

                    loadingMessage.textContent =
                        "Your ticket has not been generated yet. Please check again later.";

                    ticketCard.hidden = true;
                    errorMessage.hidden = true;

                    return;

                }


                const ticketDoc = ticketSnapshot.docs[0];

                const ticket = {

                    id: ticketDoc.id,

                    ...ticketDoc.data()

                };


                // LOAD PROMOTION DETAILS

                const promotionRef = doc(

                    db,

                    "sellers",
                    registration.sellerId,
                    "promotions",
                    registration.promotionId

                );


                const promotionSnap =
                    await getDoc(promotionRef);


                let promotionName = "QLess Promotion";


                if (promotionSnap.exists()) {

                    promotionName =
                        promotionSnap.data().promotionName ||
                        promotionName;

                }


                // LOAD BRANCH DETAILS

                const branchRef = doc(

                    db,

                    "sellers",
                    registration.sellerId,
                    "branches",
                    registration.branchId

                );


                const branchSnap =
                    await getDoc(branchRef);


                let branchName = "Assigned Branch";


                if (branchSnap.exists()) {

                    branchName =
                        branchSnap.data().branchName ||
                        branchName;

                }


                // DISPLAY TICKET DETAILS

                document.getElementById("ticketNumber").textContent =
                    ticket.ticketNumber || ticket.id;

                document.getElementById("customerName").textContent =
                    ticket.fullName ||
                    registration.fullName ||
                    "Customer";

                document.getElementById("promotionName").textContent =
                    promotionName;

                document.getElementById("branchName").textContent =
                    branchName;

                document.getElementById("groupNumber").textContent =
                    ticket.groupNumber
                        ? "Group " + ticket.groupNumber
                        : "Not assigned";

                document.getElementById("serviceStart").textContent =
                    formatTime(ticket.serviceStart);

                document.getElementById("serviceEnd").textContent =
                    formatTime(ticket.serviceEnd);

                document.getElementById("arrivalTime").textContent =
                    formatTime(ticket.arrivalTime);

                document.getElementById("ticketStatus").textContent =
                    ticket.status || "Awaiting";

                    // GENERATE TICKET QR CODE
generateTicketQR(ticket, registration);

                // SHOW TICKET

                loadingMessage.hidden = true;
                errorMessage.hidden = true;

                ticketCard.hidden = false;


            } catch (error) {

                console.error("Ticket display error:", error);

                showError(
                    "Could not display your ticket: " +
                    error.message
                );

            }

        },

        function(error) {

            console.error("Ticket listener error:", error);

            showError(
                "Could not monitor your ticket: " +
                error.message
            );

        }

    );

}


// ==========================================
// HANDLE EMAIL LINK SIGN-IN
// ==========================================

async function handleEmailLink() {

    if (!isSignInWithEmailLink(auth, window.location.href)) {

        return false;

    }


    try {

        let email = localStorage.getItem(EMAIL_KEY);


        // ASK FOR EMAIL IF LINK WAS OPENED
        // ON ANOTHER DEVICE

        if (!email) {

            email = window.prompt(
                "Enter the email address where you received the sign-in link:"
            );

        }


        if (!email) {

            showError(
                "Your email address is required to sign in."
            );

            return true;

        }


        const result = await signInWithEmailLink(

            auth,

            email.trim().toLowerCase(),

            window.location.href

        );


        verifiedCustomer = result.user;


        // REMOVE EMAIL LINK PARAMETERS

        window.history.replaceState(

            {},

            document.title,

            window.location.pathname

        );


        emailInput.value = result.user.email;

        emailInput.readOnly = true;


        let promoID = localStorage.getItem(PROMO_KEY);


        if (!promoID) {

            promoID = window.prompt(
                "Enter your Promo ID to retrieve your ticket:"
            );

        }


        if (!promoID) {

            showError(
                "Please enter your Promo ID to continue."
            );

            return true;

        }


        promoInput.value = promoID.toUpperCase();

        promoInput.readOnly = true;


        localStorage.removeItem(EMAIL_KEY);
        localStorage.removeItem(PROMO_KEY);


        logoutBtn.hidden = false;

        lookupBtn.hidden = true;


        await findCustomerRegistration(verifiedCustomer);

        return true;


    } catch (error) {

        console.error("Email sign-in error:", error);

        showError(
            "Could not verify your email link: " +
            error.message
        );

        return true;

    }

}


// ==========================================
// CUSTOMER LOOKUP FORM
// ==========================================

lookupForm.addEventListener("submit", async function(event) {

    event.preventDefault();


    const enteredEmail =
        emailInput.value.trim().toLowerCase();


    const currentUser = auth.currentUser;


    // IF CUSTOMER IS NOT SIGNED IN
    // OR USING A DIFFERENT EMAIL, SEND LINK

    if (

        !currentUser ||

        !currentUser.email ||

        currentUser.email.toLowerCase() !== enteredEmail ||

        !currentUser.emailVerified

    ) {


        // SIGN OUT A DIFFERENT OR UNVERIFIED USER

        if (currentUser) {

            await signOut(auth);

        }


        await sendEmailLink();

        return;

    }


    // CUSTOMER IS ALREADY VERIFIED

    verifiedCustomer = currentUser;

    localStorage.setItem(
        PROMO_KEY,
        promoInput.value.trim().toUpperCase()
    );

    emailInput.readOnly = true;

    logoutBtn.hidden = false;

    lookupBtn.disabled = true;

    await findCustomerRegistration(currentUser);

});


// ==========================================
// SIGN OUT
// ==========================================

logoutBtn.addEventListener("click", async function() {

    try {

        if (unsubscribeTicket) {

            unsubscribeTicket();

            unsubscribeTicket = null;

        }


        await signOut(auth);


        verifiedCustomer = null;


        window.location.href = "register.html";


    } catch (error) {

        console.error("Sign out error:", error);

        alert("Could not sign out. Please try again.");

    }

});


// ==========================================
// INITIALIZE CUSTOMER TICKET PAGE
// ==========================================

async function initializeTicketPage() {

    const emailLinkHandled = await handleEmailLink();

    if (emailLinkHandled) {

        return;

    }


    // RESTORE EXISTING SIGNED-IN CUSTOMER

    const currentUser = auth.currentUser;


    if (currentUser && currentUser.emailVerified) {

        verifiedCustomer = currentUser;

        emailInput.value = currentUser.email;

        emailInput.readOnly = true;

        logoutBtn.hidden = false;

        lookupBtn.textContent = "Find My Ticket";

    }

}


// ==========================================
// START
// ==========================================

initializeTicketPage();
