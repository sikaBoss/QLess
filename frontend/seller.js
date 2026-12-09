
// ==========================================
// QLESS - SELLER DASHBOARD
// ==========================================

import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut,
    EmailAuthProvider,
    reauthenticateWithCredential,
    updatePassword
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    doc,
    getDoc,
    collection,
    addDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    serverTimestamp,
    query,
    where,
    orderBy,
    runTransaction
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
    generateGroupSchedule,
    assignCustomersToGroups,
    scheduleRegistrationsByBranch,
    generateTicketNumber
} from "./ticket-scheduler.js";


// ==========================================
// SELLER AUTHENTICATION
// ==========================================

onAuthStateChanged(auth, async function(user) {

    if (!user) {
        window.location.href = "seller-login.html";
        return;
    }

    try {

        const sellerRef = doc(db, "sellers", user.uid);
        const sellerSnap = await getDoc(sellerRef);

        if (!sellerSnap.exists() || sellerSnap.data().role !== "seller") {

            alert("Access denied. Seller account not found.");

            await signOut(auth);

            window.location.href = "seller-login.html";

            return;
        }

        const seller = sellerSnap.data();

        console.log("Seller verified:", seller.fullName);


// ==========================================
// SETTINGS - LOAD SELLER PROFILE
// ==========================================

const sellerBusinessName = document.getElementById("sellerBusinessName");
const sellerFullName = document.getElementById("sellerFullName");
const sellerPhone = document.getElementById("sellerPhone");
const sellerEmail = document.getElementById("sellerEmail");

const settingsAccountEmail = document.getElementById("settingsAccountEmail");
const profileMessage = document.getElementById("profileMessage");

const sellerProfileForm = document.getElementById("sellerProfileForm");

// Load existing seller information

sellerBusinessName.value = seller.businessName || "";
sellerFullName.value = seller.fullName || "";
sellerPhone.value = seller.phoneNumber || "";

sellerEmail.value = user.email || "";
settingsAccountEmail.textContent = user.email || "No email available";


// ==========================================
// SETTINGS - CHANGE PASSWORD
// ==========================================

const changePasswordForm = document.getElementById("changePasswordForm");

const passwordMessage = document.getElementById("passwordMessage");

changePasswordForm.addEventListener("submit", async function(e) {

    e.preventDefault();

    const currentPassword =
        document.getElementById("currentPassword").value;

    const newPassword =
        document.getElementById("newPassword").value;

    const confirmPassword =
        document.getElementById("confirmPassword").value;

    if (newPassword !== confirmPassword) {

        passwordMessage.textContent =
            "New passwords do not match.";

        return;
    }

    if (newPassword.length < 6) {

        passwordMessage.textContent =
            "Password must contain at least 6 characters.";

        return;
    }

    try {

        passwordMessage.textContent = "Updating password...";

        const credential = EmailAuthProvider.credential(
            user.email,
            currentPassword
        );

        await reauthenticateWithCredential(user, credential);

        await updatePassword(user, newPassword);

        passwordMessage.textContent =
            "Password changed successfully!";

        changePasswordForm.reset();

    } catch (error) {

        console.error("Password change error:", error);

        if (
            error.code === "auth/invalid-credential" ||
            error.code === "auth/wrong-password" ||
            error.code === "auth/invalid-login-credentials"
        ) {

            passwordMessage.textContent =
                "Your current password is incorrect.";

        } else if (error.code === "auth/weak-password") {

            passwordMessage.textContent =
                "Please choose a stronger password.";

        } else {

            passwordMessage.textContent =
                "Unable to change password. Please try again.";

        }

    }

});


// ==========================================
// SAVE SELLER PROFILE
// ==========================================

sellerProfileForm.addEventListener("submit", async function(e) {

    e.preventDefault();

    const businessName = sellerBusinessName.value.trim();
    const fullName = sellerFullName.value.trim();
    const phoneNumber = sellerPhone.value.trim();

    if (!businessName || !fullName) {
        profileMessage.textContent = "Please complete all required fields.";
        return;
    }

    try {

        await updateDoc(sellerRef, {
            businessName: businessName,
            fullName: fullName,
            phoneNumber: phoneNumber
        });

        profileMessage.textContent = "Profile updated successfully!";

    } catch (error) {

        console.error("Profile update error:", error);

        profileMessage.textContent =
            "Unable to update profile. Please try again.";

    }

});



        // ==========================================
        // BREAK SETTINGS
        // ==========================================

        const includeBreak = document.getElementById("includeBreak");

        const breakDurationGroup =
            document.getElementById("breakDurationGroup");

        const breakDurationInput =
            document.getElementById("breakDuration");

        const breakFrequency =
            document.getElementById("breakFrequency");

        const groupsBeforeBreakGroup =
            document.getElementById("groupsBeforeBreakGroup");

        const groupsBeforeBreak =
            document.getElementById("groupsBeforeBreak");


        // ==========================================
        // ANALYTICS ELEMENTS
        // ==========================================

        const analyticsPromotionFilter =
            document.getElementById("analyticsPromotionFilter");

        const analyticsBranchFilter =
            document.getElementById("analyticsBranchFilter");

        const analyticsTotalRegistrations =
            document.getElementById("analyticsTotalRegistrations");

        const analyticsServed =
            document.getElementById("analyticsServed");

        const analyticsAwaiting =
            document.getElementById("analyticsAwaiting");

        const analyticsActivePromotions =
            document.getElementById("analyticsActivePromotions");

        const registrationAnalytics =
            document.getElementById("registrationAnalytics");

        const branchAnalytics =
            document.getElementById("branchAnalytics");

        const groupAnalytics =
            document.getElementById("groupAnalytics");


        // SHOW OR HIDE BREAK SETTINGS

        includeBreak.addEventListener("change", function() {

            if (includeBreak.checked) {

                breakDurationGroup.hidden = false;
                breakDurationInput.required = true;

                updateBreakFrequency();

            } else {

                breakDurationGroup.hidden = true;
                breakDurationInput.required = false;

                groupsBeforeBreakGroup.hidden = true;
                groupsBeforeBreak.required = false;

            }

        });


        // SHOW GROUP COUNT WHEN NEEDED

        function updateBreakFrequency() {

            if (
                includeBreak.checked &&
                breakFrequency.value === "afterGroups"
            ) {

                groupsBeforeBreakGroup.hidden = false;
                groupsBeforeBreak.required = true;

            } else {

                groupsBeforeBreakGroup.hidden = true;
                groupsBeforeBreak.required = false;

            }

        }

        breakFrequency.addEventListener(
            "change",
            updateBreakFrequency
        );


        // ==========================================
        // LOAD BRANCHES
        // ==========================================

        async function loadBranches() {

            const allBranches = document.getElementById("allBranches");

            try {

                const branchesRef = collection(
                    db,
                    "sellers",
                    user.uid,
                    "branches"
                );

                const branchesSnap = await getDocs(branchesRef);

                allBranches.innerHTML = "";

                if (branchesSnap.empty) {

                    allBranches.innerHTML =
                        "<p>No branches added yet.</p>";

                    return;
                }

                branchesSnap.forEach(function(branchDoc) {

                    const branch = branchDoc.data();

                    const branchCard = document.createElement("div");

                    branchCard.className = "stat-card";

                    const name = document.createElement("h3");
                    name.textContent = branch.branchName;

                    const address = document.createElement("p");
                    address.textContent = branch.branchAddress;

                    const capacity = document.createElement("p");

                    capacity.textContent =
                        "Capacity: " + branch.branchCapacity + " customers";


                    // EDIT BRANCH

                    const editButton = document.createElement("button");

                    editButton.type = "button";
                    editButton.textContent = "Edit";
                    editButton.className = "primary-btn";

                    editButton.addEventListener("click", async function() {

                        const newName = prompt(
                            "Enter branch name:",
                            branch.branchName
                        );

                        if (newName === null) return;

                        const newAddress = prompt(
                            "Enter branch address:",
                            branch.branchAddress
                        );

                        if (newAddress === null) return;

                        const newCapacity = prompt(
                            "Enter branch capacity:",
                            branch.branchCapacity
                        );

                        if (newCapacity === null) return;

                        const capacityNumber = Number(newCapacity);

                        if (
                            !newName.trim() ||
                            !newAddress.trim() ||
                            !Number.isInteger(capacityNumber) ||
                            capacityNumber < 1
                        ) {

                            alert("Please enter valid branch details.");

                            return;
                        }

                        try {

                            await updateDoc(
                                doc(
                                    db,
                                    "sellers",
                                    user.uid,
                                    "branches",
                                    branchDoc.id
                                ),
                                {
                                    branchName: newName.trim(),
                                    branchAddress: newAddress.trim(),
                                    branchCapacity: capacityNumber
                                }
                            );

                            alert("Branch updated successfully!");

                            await loadBranches();
                            await loadBranchCheckboxes();

                        } catch (error) {

                            console.error(error);

                            alert(
                                "Could not update branch: " + error.message
                            );

                        }

                    });


                    // DELETE BRANCH

                    const deleteButton = document.createElement("button");

                    deleteButton.type = "button";
                    deleteButton.textContent = "Delete";
                    deleteButton.className = "secondary-btn";

                    deleteButton.addEventListener("click", async function() {

                        const confirmDelete = confirm(
                            "Are you sure you want to delete " +
                            branch.branchName + "?"
                        );

                        if (!confirmDelete) return;

                        try {

                            await deleteDoc(
                                doc(
                                    db,
                                    "sellers",
                                    user.uid,
                                    "branches",
                                    branchDoc.id
                                )
                            );

                            alert("Branch deleted successfully!");

                            await loadBranches();
                            await loadBranchCheckboxes();

                        } catch (error) {

                            console.error(error);

                            alert(
                                "Could not delete branch: " + error.message
                            );

                        }

                    });


                    branchCard.appendChild(name);
                    branchCard.appendChild(address);
                    branchCard.appendChild(capacity);
                    branchCard.appendChild(editButton);
                    branchCard.appendChild(deleteButton);

                    allBranches.appendChild(branchCard);

                });

            } catch (error) {

                console.error("Error loading branches:", error);

                allBranches.innerHTML =
                    "<p>Could not load branches.</p>";

            }

        }


        // ==========================================
        // LOAD BRANCHES AS PROMOTION CHECKBOXES
        // ==========================================

        async function loadBranchCheckboxes() {

            const container =
                document.getElementById("branchCheckboxes");

            try {

                const branchesRef = collection(
                    db,
                    "sellers",
                    user.uid,
                    "branches"
                );

                const branchesSnap = await getDocs(branchesRef);

                container.innerHTML = "";

                if (branchesSnap.empty) {

                    container.innerHTML =
                        "<p>No branches available yet.</p>";

                    return;
                }

                branchesSnap.forEach(function(branchDoc) {

                    const branch = branchDoc.data();

                    const label = document.createElement("label");

                    const checkbox = document.createElement("input");

                    checkbox.type = "checkbox";
                    checkbox.value = branchDoc.id;
                    checkbox.name = "participatingBranches";

                    label.appendChild(checkbox);

                    label.appendChild(
                        document.createTextNode(
                            " " + branch.branchName
                        )
                    );

                    container.appendChild(label);

                });

            } catch (error) {

                console.error(
                    "Error loading promotion branches:",
                    error
                );

                container.innerHTML =
                    "<p>Could not load branches.</p>";

            }

        }


        // ==========================================
        // COPY TEXT TO CLIPBOARD
        // ==========================================

        async function copyText(textToCopy) {

            try {

                await navigator.clipboard.writeText(textToCopy);

                return true;

            } catch (error) {

                console.error("Clipboard error:", error);

                window.prompt("Copy this text:", textToCopy);

                return false;

            }

        }


        // ==========================================
        // LOAD SAVED PROMOTIONS
        // ==========================================

        async function loadPromotions() {

            const allPromotions =
                document.getElementById("allPromotions");

            const recentPromotions =
                document.getElementById("recentPromotions");

            const totalPromotions =
                document.getElementById("totalPromotions");

            try {

                const promotionsRef = collection(
                    db,
                    "sellers",
                    user.uid,
                    "promotions"
                );

                const promotionsSnap = await getDocs(promotionsRef);

                const branchesRef = collection(
                    db,
                    "sellers",
                    user.uid,
                    "branches"
                );

                const branchesSnap = await getDocs(branchesRef);

                const branchNames = {};

                branchesSnap.forEach(function(branchDoc) {

                    branchNames[branchDoc.id] =
                        branchDoc.data().branchName;

                });

                totalPromotions.textContent = promotionsSnap.size;

                allPromotions.innerHTML = "";
                recentPromotions.innerHTML = "";

                if (promotionsSnap.empty) {

                    allPromotions.innerHTML =
                        "<p>No promotions created yet.</p>";

                    recentPromotions.innerHTML =
                        "<p>No promotions created yet.</p>";

                    return;
                }

                promotionsSnap.forEach(function(promotionDoc) {

                    const promotion = promotionDoc.data();

                    const branchIds = Array.isArray(promotion.branchIds)
                        ? promotion.branchIds
                        : [];

                    const branchList = branchIds.map(function(branchId) {

                        return branchNames[branchId] || "Unknown branch";

                    }).join(", ");


                    // PROMOTION CARD

                    const card = document.createElement("div");

                    card.className = "stat-card";

                    const name = document.createElement("h3");

                    name.textContent = promotion.promotionName;

                    const promoID = document.createElement("p");

                    promoID.textContent =
                        "Promo ID: " + promotion.promoID;

                    const deadline = document.createElement("p");

                    deadline.textContent =
                        "Registration Deadline: " +
                        promotion.registrationDeadline;

                    const startingTime = document.createElement("p");

                    startingTime.textContent =
                        "Starting Service: " + promotion.startingTime;

                    const endingTime = document.createElement("p");

                    endingTime.textContent =
                        "Ending Service: " +
                        (promotion.endingTime || "Not set");

                    const groupSize = document.createElement("p");

                    groupSize.textContent =
                        "Customers Per Group: " +
                        promotion.customersPerGroup;

                    const groupHours = document.createElement("p");

                    groupHours.textContent =
                        "Hours Per Group: " +
                        promotion.hoursPerGroup;


                    const breakInfo = document.createElement("p");

                    if (promotion.includeBreak) {

                        if (promotion.breakFrequency === "afterGroups") {

                            breakInfo.textContent =
                                "Break: " +
                                promotion.breakDuration +
                                " minutes after every " +
                                promotion.groupsBeforeBreak +
                                " groups";

                        } else {

                            breakInfo.textContent =
                                "Break: " +
                                promotion.breakDuration +
                                " minutes after every group";

                        }

                    } else {

                        breakInfo.textContent = "Break: Not included";

                    }


                    const arrivalInfo = document.createElement("p");

                    arrivalInfo.textContent =
                        "Customer Arrival: " +
                        (promotion.arrivalMinutesBefore ?? 20) +
                        " minutes before service";

                    const branches = document.createElement("p");

                    branches.textContent =
                        "Participating Branches: " + branchList;


                    card.appendChild(name);
                    card.appendChild(promoID);
                    card.appendChild(deadline);
                    card.appendChild(startingTime);
                    card.appendChild(endingTime);
                    card.appendChild(groupSize);
                    card.appendChild(groupHours);
                    card.appendChild(breakInfo);
                    card.appendChild(arrivalInfo);
                    card.appendChild(branches);


                    // DASHBOARD COPY WITHOUT ACTION BUTTONS

                    recentPromotions.appendChild(
                        card.cloneNode(true)
                    );


                    // COPY PROMO ID

                    const copyButton = document.createElement("button");

                    copyButton.type = "button";
                    copyButton.textContent = "Copy Promo ID";
                    copyButton.className = "secondary-btn";

                    copyButton.addEventListener("click", async function() {

                        const copied = await copyText(promotion.promoID);

                        if (copied) {
                            alert("Promo ID copied successfully!");
                        }

                    });


                    // SHARE PROMOTION

                    const shareButton = document.createElement("button");

                    shareButton.type = "button";
                    shareButton.textContent = "Share Promotion";
                    shareButton.className = "primary-btn";

                    shareButton.addEventListener("click", async function() {

                        const announcement =
                            "Join " + promotion.promotionName +
                            " on QLess!\n\n" +
                            "Promo ID: " + promotion.promoID +
                            "\n\n" +
                            "To register, visit the QLess registration page " +
                            "and enter this Promo ID.";

                        if (navigator.share) {

                            try {

                                await navigator.share({
                                    title: promotion.promotionName,
                                    text: announcement
                                });

                            } catch (error) {

                                if (error.name !== "AbortError") {

                                    console.error(
                                        "Sharing error:",
                                        error
                                    );

                                    alert("Could not share promotion.");

                                }

                            }

                        } else {

                            await copyText(announcement);

                            alert(
                                "Sharing is not supported on this browser. " +
                                "The promotion announcement has been " +
                                "prepared for copying."
                            );

                        }

                    });


                    // EDIT PROMOTION

                    const editButton = document.createElement("button");

                    editButton.type = "button";
                    editButton.textContent = "Edit Promotion";
                    editButton.className = "primary-btn";

                    editButton.addEventListener("click", async function() {

                        const newName = prompt(
                            "Enter the new promotion name:",
                            promotion.promotionName
                        );

                        if (newName === null) return;

                        const newPromoID = prompt(
                            "Enter the new Promo ID:",
                            promotion.promoID
                        );

                        if (newPromoID === null) return;

                        const newDeadline = prompt(
                            "Enter registration deadline (YYYY-MM-DDTHH:MM):",
                            promotion.registrationDeadline
                        );

                        if (newDeadline === null) return;

                        const newStartingTime = prompt(
                            "Enter starting service time (YYYY-MM-DDTHH:MM):",
                            promotion.startingTime
                        );

                        if (newStartingTime === null) return;

                        const newEndingTime = prompt(
                            "Enter ending service time (YYYY-MM-DDTHH:MM):",
                            promotion.endingTime || ""
                        );

                        if (newEndingTime === null) return;

                        const arrivalInput = prompt(
                            "Customer arrival time before service:\n" +
                            "Enter 10, 20 or 30:",
                            promotion.arrivalMinutesBefore ?? 20
                        );

                        if (arrivalInput === null) return;

                        const newArrivalMinutesBefore =
                            Number(arrivalInput);

                        const customersInput = prompt(
                            "Enter customers per group:",
                            promotion.customersPerGroup
                        );

                        if (customersInput === null) return;

                        const hoursInput = prompt(
                            "Enter hours per group:",
                            promotion.hoursPerGroup
                        );

                        if (hoursInput === null) return;


                        const newIncludeBreak = confirm(
                            "Include breaks between groups?\n\n" +
                            "Click OK for Yes or Cancel for No."
                        );

                        let newBreakDuration = 0;
                        let newBreakFrequency = "everyGroup";
                        let newGroupsBeforeBreak = 0;

                        if (newIncludeBreak) {

                            const breakInput = prompt(
                                "Enter break duration in minutes:",
                                promotion.breakDuration || 20
                            );

                            if (breakInput === null) return;

                            newBreakDuration = Number(breakInput);

                            if (
                                !Number.isInteger(newBreakDuration) ||
                                newBreakDuration < 1
                            ) {

                                alert("Please enter a valid break duration.");

                                return;
                            }

                            const frequencyInput = prompt(
                                "When should breaks happen?\n\n" +
                                "1. After every group\n" +
                                "2. After a selected number of groups\n\n" +
                                "Enter 1 or 2:",
                                promotion.breakFrequency === "afterGroups"
                                    ? "2"
                                    : "1"
                            );

                            if (frequencyInput === null) return;

                            if (frequencyInput === "1") {

                                newBreakFrequency = "everyGroup";

                            } else if (frequencyInput === "2") {

                                newBreakFrequency = "afterGroups";

                                const groupsInput = prompt(
                                    "How many groups should be completed before a break?",
                                    promotion.groupsBeforeBreak || 3
                                );

                                if (groupsInput === null) return;

                                newGroupsBeforeBreak = Number(groupsInput);

                                if (
                                    !Number.isInteger(newGroupsBeforeBreak) ||
                                    newGroupsBeforeBreak < 2
                                ) {

                                    alert(
                                        "Enter a valid number of groups (at least 2)."
                                    );

                                    return;
                                }

                            } else {

                                alert("Please enter 1 or 2.");

                                return;
                            }

                        }


                        const newCustomers = Number(customersInput);

                        const newHours = Number(hoursInput);


                        // VALIDATE PROMOTION DETAILS

                        if (
                            !newName.trim() ||
                            !newPromoID.trim() ||
                            !newDeadline ||
                            !newStartingTime ||
                            !newEndingTime ||
                            !Number.isInteger(newCustomers) ||
                            newCustomers < 1 ||
                            !Number.isFinite(newHours) ||
                            newHours <= 0 ||
                            ![10, 20, 30].includes(
                                newArrivalMinutesBefore
                            )
                        ) {

                            alert("Please enter valid promotion details.");

                            return;
                        }

                        if (
                            new Date(newDeadline) <= new Date() ||
                            new Date(newStartingTime) <= new Date(newDeadline) ||
                            new Date(newEndingTime) <= new Date(newStartingTime)
                        ) {

                            alert(
                                "Please check the registration deadline, " +
                                "starting time and ending time."
                            );

                            return;
                        }


                        // UPDATE FIRESTORE

                        try {

                            await updateDoc(
                                doc(
                                    db,
                                    "sellers",
                                    user.uid,
                                    "promotions",
                                    promotionDoc.id
                                ),
                                {
                                    promotionName: newName.trim(),

                                    promoID:
                                        newPromoID.trim().toUpperCase(),

                                    registrationDeadline: newDeadline,

                                    startingTime: newStartingTime,

                                    endingTime: newEndingTime,

                                    arrivalMinutesBefore:
                                        newArrivalMinutesBefore,

                                    customersPerGroup: newCustomers,

                                    hoursPerGroup: newHours,

                                    includeBreak: newIncludeBreak,

                                    breakDuration: newBreakDuration,

                                    breakFrequency: newBreakFrequency,

                                    groupsBeforeBreak: newGroupsBeforeBreak

                                }
                            );

                            alert("Promotion updated successfully!");

                            await loadPromotions();

                        } catch (error) {

                            console.error(
                                "Promotion update error:",
                                error
                            );

                            alert(
                                "Could not update promotion: " +
                                error.message
                            );

                        }

                    });


                    // DELETE PROMOTION

                    const deleteButton = document.createElement("button");

                    deleteButton.type = "button";
                    deleteButton.textContent = "Delete Promotion";
                    deleteButton.className = "secondary-btn";

                    deleteButton.addEventListener("click", async function() {

                        const confirmDelete = confirm(
                            "Are you sure you want to delete " +
                            promotion.promotionName + "?"
                        );

                        if (!confirmDelete) return;

                        try {

                            await deleteDoc(
                                doc(
                                    db,
                                    "sellers",
                                    user.uid,
                                    "promotions",
                                    promotionDoc.id
                                )
                            );

                            alert("Promotion deleted successfully!");

                            await loadPromotions();

                        } catch (error) {

                            console.error(
                                "Promotion deletion error:",
                                error
                            );

                            alert(
                                "Could not delete promotion: " +
                                error.message
                            );

                        }

                    });


                    // ADD BUTTONS TO PROMOTION CARD

                    card.appendChild(copyButton);
                    card.appendChild(shareButton);
                    card.appendChild(editButton);
                    card.appendChild(deleteButton);

                    allPromotions.appendChild(card);

                });

            } catch (error) {

                console.error("Error loading promotions:", error);

                allPromotions.innerHTML =
                    "<p>Could not load promotions.</p>";

            }

        }


        // ==========================================
        // ADD BRANCH
        // ==========================================

        const branchForm = document.getElementById("branchForm");

        branchForm.addEventListener("submit", async function(event) {

            event.preventDefault();

            const branchName =
                document.getElementById("branchName").value.trim();

            const branchAddress =
                document.getElementById("branchAddress").value.trim();

            const branchCapacity = Number(
                document.getElementById("branchCapacity").value
            );

            if (
                !branchName ||
                !branchAddress ||
                !Number.isInteger(branchCapacity) ||
                branchCapacity < 1
            ) {

                alert("Please enter valid branch details.");

                return;
            }

            const branchButton =
                branchForm.querySelector("button[type='submit']");

            try {

                branchButton.disabled = true;
                branchButton.textContent = "Saving...";

                await addDoc(
                    collection(
                        db,
                        "sellers",
                        user.uid,
                        "branches"
                    ),
                    {
                        branchName: branchName,
                        branchAddress: branchAddress,
                        branchCapacity: branchCapacity,
                        createdAt: serverTimestamp()
                    }
                );

                alert("Branch added successfully!");

                branchForm.reset();

                await loadBranches();
                await loadBranchCheckboxes();

            } catch (error) {

                console.error("Branch saving error:", error);

                alert(
                    "Could not save branch: " + error.message
                );

            } finally {

                branchButton.disabled = false;
                branchButton.textContent = "Add Branch";

            }

        });


        // ==========================================
        // CREATE PROMOTION
        // ==========================================

        const promotionForm =
            document.getElementById("promotionForm");

        const promotionFormContainer =
            document.getElementById("promotionFormContainer");

        promotionForm.addEventListener("submit", async function(event) {

            event.preventDefault();

            const promotionName =
                document.getElementById("promotionName").value.trim();

            const promoID =
                document.getElementById("promoID")
                    .value.trim().toUpperCase();

            const registrationDeadline =
                document.getElementById("registrationDeadline").value;

            const startingTime =
                document.getElementById("startingTime").value;

            const endingTime =
                document.getElementById("endingTime").value;

            const arrivalMinutesBefore = Number(
                document.getElementById("arrivalMinutesBefore").value
            );

            const customersPerGroup = Number(
                document.getElementById("customersPerGroup").value
            );

            const hoursPerGroup = Number(
                document.getElementById("hoursPerGroup").value
            );


            const includeBreak =
                document.getElementById("includeBreak").checked;

            const breakDuration = includeBreak
                ? Number(document.getElementById("breakDuration").value)
                : 0;

            const breakFrequency = includeBreak
                ? document.getElementById("breakFrequency").value
                : "everyGroup";

            const groupsBeforeBreak = includeBreak &&
                breakFrequency === "afterGroups"
                ? Number(document.getElementById("groupsBeforeBreak").value)
                : 0;


            // SELECTED BRANCHES

            const selectedBranches = document.querySelectorAll(
                'input[name="participatingBranches"]:checked'
            );

            const branchIds = [];

            selectedBranches.forEach(function(checkbox) {
                branchIds.push(checkbox.value);
            });

            if (branchIds.length === 0) {

                alert("Please select at least one participating branch.");

                return;
            }


            // VALIDATE DATES

            const deadlineDate = new Date(registrationDeadline);
            const serviceDate = new Date(startingTime);
            const endingDate = new Date(endingTime);

            if (
                !registrationDeadline ||
                !startingTime ||
                !endingTime ||
                Number.isNaN(deadlineDate.getTime()) ||
                Number.isNaN(serviceDate.getTime()) ||
                Number.isNaN(endingDate.getTime())
            ) {

                alert("Please enter valid promotion dates and times.");

                return;
            }

            if (deadlineDate <= new Date()) {

                alert("Registration deadline must be in the future.");

                return;
            }

            if (serviceDate <= deadlineDate) {

                alert(
                    "Starting service time must be after " +
                    "the registration deadline."
                );

                return;
            }

            if (endingDate <= serviceDate) {

                alert(
                    "Ending service time must be after " +
                    "starting service time."
                );

                return;
            }

            if (![10, 20, 30].includes(arrivalMinutesBefore)) {

                alert("Please select a valid customer arrival time.");

                return;
            }


            // VALIDATE GROUP SETTINGS

            if (
                !Number.isInteger(customersPerGroup) ||
                customersPerGroup < 1 ||
                !Number.isFinite(hoursPerGroup) ||
                hoursPerGroup <= 0
            ) {

                alert("Please enter valid group values.");

                return;
            }


            // VALIDATE BREAK SETTINGS

            if (
                includeBreak &&
                (
                    !Number.isInteger(breakDuration) ||
                    breakDuration < 1 ||
                    !["everyGroup", "afterGroups"].includes(breakFrequency) ||
                    (
                        breakFrequency === "afterGroups" &&
                        (
                            !Number.isInteger(groupsBeforeBreak) ||
                            groupsBeforeBreak < 2
                        )
                    )
                )
            ) {

                alert("Please enter valid break settings.");

                return;
            }


            // SAVE PROMOTION

            const saveButton =
                promotionForm.querySelector("button[type='submit']");

            try {

                saveButton.disabled = true;
                saveButton.textContent = "Saving...";

                await addDoc(
                    collection(
                        db,
                        "sellers",
                        user.uid,
                        "promotions"
                    ),
                    {
                        promotionName: promotionName,

                        promoID: promoID,

                        registrationDeadline: registrationDeadline,

                        startingTime: startingTime,

                        endingTime: endingTime,

                        arrivalMinutesBefore: arrivalMinutesBefore,

                        customersPerGroup: customersPerGroup,

                        hoursPerGroup: hoursPerGroup,

                        includeBreak: includeBreak,

                        breakDuration: breakDuration,

                        breakFrequency: breakFrequency,

                        groupsBeforeBreak: groupsBeforeBreak,

                        branchIds: branchIds,

                        status: "created",

                        createdAt: serverTimestamp()

                    }
                );

                alert("Promotion created successfully!");

                promotionForm.reset();

                breakDurationGroup.hidden = true;

                breakDurationInput.required = false;

                groupsBeforeBreakGroup.hidden = true;

                groupsBeforeBreak.required = false;

                promotionFormContainer.hidden = true;

                await loadPromotions();

            } catch (error) {

                console.error("Promotion saving error:", error);

                alert(
                    "Could not save promotion: " + error.message
                );

            } finally {

                saveButton.disabled = false;

                saveButton.textContent = "Save Promotion";

            }

        });


        // ==========================================
        // SHOW AND HIDE PROMOTION FORM
        // ==========================================

        const showPromotionForm =
            document.getElementById("showPromotionForm");

        const cancelPromotion =
            document.getElementById("cancelPromotion");

        showPromotionForm.addEventListener("click", function() {
            promotionFormContainer.hidden = false;
        });

        cancelPromotion.addEventListener("click", function() {
            promotionFormContainer.hidden = true;
        });


        // ==========================================
        // MOBILE MENU
        // ==========================================

        const menuBtn = document.getElementById("menuBtn");

        const sidebar = document.getElementById("sidebar");

        if (menuBtn && sidebar) {

            menuBtn.addEventListener("click", function() {
                sidebar.classList.toggle("open");
            });

        }


        // ==========================================
        // DASHBOARD NAVIGATION
        // ==========================================

        const navLinks =
            document.querySelectorAll(".nav-link");

        const pages =
            document.querySelectorAll(".page");

        function openPage(pageName) {

            navLinks.forEach(function(link) {
                link.classList.remove("active");
            });

            pages.forEach(function(page) {
                page.classList.remove("active");
            });

            const selectedPage =
                document.getElementById(pageName);

            if (selectedPage) {
                selectedPage.classList.add("active");
            }

            navLinks.forEach(function(link) {

                if (link.getAttribute("data-page") === pageName) {
                    link.classList.add("active");
                }

            });

            if (sidebar) {
                sidebar.classList.remove("open");
            }

        }

        navLinks.forEach(function(link) {

            link.addEventListener("click", function(event) {

                event.preventDefault();

                const pageName =
                    link.getAttribute("data-page");

                openPage(pageName);

            });

        });


        // VIEW ALL PROMOTIONS BUTTON

        const viewAllButton = document.querySelector(
            '.section-heading button[data-page="promotions"]'
        );

        if (viewAllButton) {

            viewAllButton.addEventListener("click", function() {
                openPage("promotions");
            });

        }


        // ==========================================
        // LOG OUT
        // ==========================================

        const logoutBtn =
            document.getElementById("logoutBtn");

        if (logoutBtn) {

            logoutBtn.addEventListener("click", async function(event) {

                event.preventDefault();

                await signOut(auth);

                window.location.href = "seller-login.html";

            });

        }


        // ==========================================
        // LOAD CUSTOMER REGISTRATIONS
        // ==========================================

        async function loadRegistrations() {

            const registrationsList =
                document.getElementById("registrationsList");

            const registrationCount =
                document.getElementById("registrationCount");

            const totalRegistrations =
                document.getElementById("totalRegistrations");

            const promotionFilter =
                document.getElementById("registrationPromotionFilter");

            try {

                registrationsList.innerHTML =
                    "<p>Loading registrations...</p>";


                // GET SELLER PROMOTIONS

                const promotionsRef = collection(
                    db,
                    "sellers",
                    user.uid,
                    "promotions"
                );

                const promotionsSnap = await getDocs(promotionsRef);

                const promotionNames = {};
                const promotionOptions = [];

                promotionsSnap.forEach(function(promotionDoc) {

                    const promotion = promotionDoc.data();

                    promotionNames[promotionDoc.id] =
                        promotion.promotionName;

                    promotionOptions.push({
                        id: promotionDoc.id,
                        name: promotion.promotionName
                    });

                });


                // POPULATE PROMOTION FILTER

                promotionFilter.innerHTML =
                    '<option value="all">All Promotions</option>';

                promotionOptions.forEach(function(promotion) {

                    const option = document.createElement("option");

                    option.value = promotion.id;
                    option.textContent = promotion.name;

                    promotionFilter.appendChild(option);

                });


                // GET CUSTOMER REGISTRATIONS

                const registrationsRef =
                    collection(db, "registrations");

                const registrationsQuery = query(
                    registrationsRef,
                    where("sellerId", "==", user.uid),
                    orderBy("registeredAt", "desc")
                );

                const registrationsSnap =
                    await getDocs(registrationsQuery);

                const registrations = [];

                registrationsSnap.forEach(function(registrationDoc) {

                    registrations.push({
                        id: registrationDoc.id,
                        ...registrationDoc.data()
                    });

                });


                // UPDATE STATISTICS

                if (totalRegistrations) {
                    totalRegistrations.textContent =
                        registrations.length;
                }

                registrationCount.textContent =
                    registrations.length;


                // DISPLAY REGISTRATIONS

                function displayRegistrations() {

                    registrationsList.innerHTML = "";

                    const selectedPromotion =
                        promotionFilter.value;

                    const filteredRegistrations =
                        selectedPromotion === "all"
                            ? registrations
                            : registrations.filter(function(registration) {

                                return (
                                    registration.promotionId ===
                                    selectedPromotion
                                );

                            });

                    if (filteredRegistrations.length === 0) {

                        registrationsList.innerHTML =
                            "<p>No customer registrations found.</p>";

                        return;
                    }

                    filteredRegistrations.forEach(function(registration) {

                        const card = document.createElement("div");

                        card.className = "stat-card";

                        const name = document.createElement("h3");

                        name.textContent =
                            registration.fullName || "Unknown customer";

                        const phone = document.createElement("p");

                        phone.textContent =
                            "Phone: " +
                            (registration.phoneNumber || "Not available");

                        const promotion = document.createElement("p");

                        promotion.textContent =
                            "Promotion: " +
                            (
                                promotionNames[registration.promotionId] ||
                                "Unknown promotion"
                            );

                        const branch = document.createElement("p");

                        branch.textContent =
                            "Branch ID: " +
                            (registration.branchId || "Not available");

                        const status = document.createElement("p");

                        status.textContent =
                            "Status: " +
                            (registration.status || "Registered");

                        const registeredAt = document.createElement("p");

                        let registrationDate = "Not available";

                        if (
                            registration.registeredAt &&
                            registration.registeredAt.toDate
                        ) {

                            registrationDate =
                                registration.registeredAt
                                    .toDate()
                                    .toLocaleString();

                        }

                        registeredAt.textContent =
                            "Registered: " + registrationDate;

                        card.appendChild(name);
                        card.appendChild(phone);
                        card.appendChild(promotion);
                        card.appendChild(branch);
                        card.appendChild(status);
                        card.appendChild(registeredAt);

                        registrationsList.appendChild(card);

                    });

                }


                displayRegistrations();

                promotionFilter.onchange = displayRegistrations;

            } catch (error) {

                console.error(
                    "Registration loading error:",
                    error
                );

                registrationsList.textContent =
                    "Could not load registrations: " + error.message;

            }

        }


        // ==========================================
        // ANALYTICS DATA
        // ==========================================

        let analyticsRegistrations = [];
        let analyticsTickets = [];
        let analyticsPromotions = [];
        let analyticsBranches = [];


        async function loadAnalyticsData() {

            try {

                // LOAD PROMOTIONS

                const promotionsRef = collection(
                    db,
                    "sellers",
                    user.uid,
                    "promotions"
                );

                const promotionsSnap = await getDocs(promotionsRef);

                analyticsPromotions = [];

                promotionsSnap.forEach(function(promotionDoc) {

                    analyticsPromotions.push({
                        id: promotionDoc.id,
                        ...promotionDoc.data()
                    });

                });


                // ==========================================
                // DISPLAY ANALYTICS
                // ==========================================

                function displayAnalytics() {

                    const selectedPromotion =
                        analyticsPromotionFilter.value;

                    const selectedBranch =
                        analyticsBranchFilter.value;


                    // FILTER REGISTRATIONS

                    const filteredRegistrations =
                        analyticsRegistrations.filter(function(registration) {

                            const promotionMatches =
                                selectedPromotion === "all" ||
                                registration.promotionId === selectedPromotion;

                            const branchMatches =
                                selectedBranch === "all" ||
                                registration.branchId === selectedBranch;

                            return promotionMatches && branchMatches;

                        });


                    // FILTER TICKETS

                    const filteredTickets =
                        analyticsTickets.filter(function(ticket) {

                            const promotionMatches =
                                selectedPromotion === "all" ||
                                ticket.promotionId === selectedPromotion;

                            const branchMatches =
                                selectedBranch === "all" ||
                                ticket.branchId === selectedBranch;

                            return promotionMatches && branchMatches;

                        });


                    // CALCULATE TOTALS

                    const servedTickets =
                        filteredTickets.filter(function(ticket) {
                            return ticket.status === "served";
                        });

                    const awaitingTickets =
                        filteredTickets.filter(function(ticket) {
                            return ticket.status === "awaiting";
                        });


                    analyticsTotalRegistrations.textContent =
                        filteredRegistrations.length;

                    analyticsServed.textContent =
                        servedTickets.length;

                    analyticsAwaiting.textContent =
                        awaitingTickets.length;


                    // ACTIVE PROMOTIONS

                    const activePromotions =
                        analyticsPromotions.filter(function(promotion) {

                            const promotionMatches =
                                selectedPromotion === "all" ||
                                promotion.id === selectedPromotion;

                            const branchMatches =
                                selectedBranch === "all" ||
                                (promotion.branchIds || []).includes(selectedBranch);

                            return promotionMatches &&
                                branchMatches &&
                                new Date(promotion.registrationDeadline) > new Date();

                        });

                    analyticsActivePromotions.textContent =
                        activePromotions.length;


                    // REGISTRATION PERFORMANCE

                    registrationAnalytics.innerHTML = "";

                    const dailyRegistrations = {};

                    filteredRegistrations.forEach(function(registration) {

                        if (!registration.registeredAt) return;

                        const date = registration.registeredAt
                            .toDate()
                            .toLocaleDateString();

                        dailyRegistrations[date] =
                            (dailyRegistrations[date] || 0) + 1;

                    });

                    const registrationDates =
                        Object.keys(dailyRegistrations).sort(function(a, b) {
                            return new Date(b) - new Date(a);
                        });

                    if (registrationDates.length === 0) {

                        registrationAnalytics.textContent =
                            "No registration records available.";

                    } else {

                        registrationDates.forEach(function(date) {

                            const item = document.createElement("p");

                            item.textContent =
                                date + ": " +
                                dailyRegistrations[date] +
                                " registrations";

                            registrationAnalytics.appendChild(item);

                        });

                    }


                    // ==========================================
                    // BRANCH PERFORMANCE
                    // ==========================================

                    branchAnalytics.innerHTML = "";

                    const branchPerformance = {};

                    analyticsBranches.forEach(function(branch) {

                        branchPerformance[branch.id] = {
                            name: branch.branchName,
                            registrations: 0,
                            served: 0,
                            awaiting: 0
                        };

                    });


                    // ==========================================
                    // GROUP PERFORMANCE
                    // ==========================================

                    groupAnalytics.innerHTML = "";

                    const groupPerformance = {};

                    filteredTickets.forEach(function(ticket) {

                        const key =
                            ticket.promotionId + "_" +
                            ticket.branchId + "_" +
                            ticket.groupNumber;

                        if (!groupPerformance[key]) {

                            groupPerformance[key] = {
                                promotionId: ticket.promotionId,
                                branchId: ticket.branchId,
                                groupNumber: ticket.groupNumber,
                                total: 0,
                                served: 0,
                                awaiting: 0,
                                serviceStart: ticket.serviceStart,
                                serviceEnd: ticket.serviceEnd
                            };

                        }

                        const group = groupPerformance[key];

                        group.total++;

                        if (ticket.status === "served") {
                            group.served++;
                        }

                        if (ticket.status === "awaiting") {
                            group.awaiting++;
                        }

                    });


                    const groups = Object.values(groupPerformance);

                    groups.sort(function(a, b) {

                        if (a.branchId !== b.branchId) {
                            return a.branchId.localeCompare(b.branchId);
                        }

                        return Number(a.groupNumber) -
                            Number(b.groupNumber);

                    });


                    if (groups.length === 0) {

                        groupAnalytics.textContent =
                            "No group tickets available yet.";

                    } else {

                        groups.forEach(function(group) {

                            const branch = analyticsBranches.find(function(item) {
                                return item.id === group.branchId;
                            });

                            const promotion = analyticsPromotions.find(function(item) {
                                return item.id === group.promotionId;
                            });

                            const card = document.createElement("div");

                            card.className = "stat-card";

                            const heading = document.createElement("h3");

                            heading.textContent =
                                "Group " + group.groupNumber +
                                " - " + (branch?.branchName || "Unknown Branch");

                            const promotionName = document.createElement("p");

                            promotionName.textContent =
                                "Promotion: " +
                                (promotion?.promotionName || "Unknown Promotion");

                            const total = document.createElement("p");

                            total.textContent =
                                "Total customers: " + group.total;

                            const served = document.createElement("p");

                            served.textContent =
                                "Served: " + group.served;

                            const awaiting = document.createElement("p");

                            awaiting.textContent =
                                "Awaiting service: " + group.awaiting;

                            const progress = document.createElement("p");

                            const percentage = group.total > 0
                                ? Math.round(
                                    (group.served / group.total) * 100
                                )
                                : 0;

                            progress.textContent =
                                "Group progress: " + percentage + "%";

                            card.appendChild(heading);
                            card.appendChild(promotionName);
                            card.appendChild(total);
                            card.appendChild(served);
                            card.appendChild(awaiting);
                            card.appendChild(progress);

                            groupAnalytics.appendChild(card);

                        });

                    }


                    // COUNT BRANCH REGISTRATIONS

                    filteredRegistrations.forEach(function(registration) {

                        const branch =
                            branchPerformance[registration.branchId];

                        if (branch) {
                            branch.registrations++;
                        }

                    });


                    // COUNT BRANCH TICKETS

                    filteredTickets.forEach(function(ticket) {

                        const branch =
                            branchPerformance[ticket.branchId];

                        if (!branch) return;

                        if (ticket.status === "served") {
                            branch.served++;
                        }

                        if (ticket.status === "awaiting") {
                            branch.awaiting++;
                        }

                    });


                    // DISPLAY BRANCH RESULTS

                    const performanceList =
                        Object.values(branchPerformance);

                    const displayedBranches =
                        selectedBranch === "all"
                            ? performanceList
                            : performanceList.filter(function(branch) {
                                return analyticsBranches.some(function(originalBranch) {
                                    return originalBranch.id === selectedBranch;
                                });
                            });

                    if (displayedBranches.length === 0) {

                        branchAnalytics.textContent =
                            "No branch performance data available.";

                    } else {

                        displayedBranches.forEach(function(branch) {

                            const card = document.createElement("div");

                            card.className = "stat-card";

                            const name = document.createElement("h3");
                            name.textContent = branch.name;

                            const registrations = document.createElement("p");
                            registrations.textContent =
                                "Registrations: " + branch.registrations;

                            const served = document.createElement("p");
                            served.textContent =
                                "Customers served: " + branch.served;

                            const awaiting = document.createElement("p");
                            awaiting.textContent =
                                "Awaiting service: " + branch.awaiting;

                            card.appendChild(name);
                            card.appendChild(registrations);
                            card.appendChild(served);
                            card.appendChild(awaiting);

                            branchAnalytics.appendChild(card);

                        });

                    }

                }


                // ==========================================
                // LOAD BRANCHES
                // ==========================================

                const branchesRef = collection(
                    db,
                    "sellers",
                    user.uid,
                    "branches"
                );

                const branchesSnap = await getDocs(branchesRef);

                analyticsBranches = [];

                branchesSnap.forEach(function(branchDoc) {

                    analyticsBranches.push({
                        id: branchDoc.id,
                        ...branchDoc.data()
                    });

                });


                // ==========================================
                // LOAD REGISTRATIONS
                // ==========================================

                const registrationsRef = collection(
                    db,
                    "registrations"
                );

                const registrationsQuery = query(
                    registrationsRef,
                    where("sellerId", "==", user.uid)
                );

                const registrationsSnap =
                    await getDocs(registrationsQuery);

                analyticsRegistrations = [];

                registrationsSnap.forEach(function(registrationDoc) {

                    analyticsRegistrations.push({
                        id: registrationDoc.id,
                        ...registrationDoc.data()
                    });

                });


                // ==========================================
                // LOAD TICKETS FROM EACH PROMOTION
                // ==========================================

                analyticsTickets = [];

                for (const promotion of analyticsPromotions) {

                    const ticketsRef = collection(
                        db,
                        "sellers",
                        user.uid,
                        "promotions",
                        promotion.id,
                        "tickets"
                    );

                    const ticketsSnap = await getDocs(ticketsRef);

                    ticketsSnap.forEach(function(ticketDoc) {

                        analyticsTickets.push({
                            id: ticketDoc.id,
                            ...ticketDoc.data()
                        });

                    });

                }


                // ==========================================
                // POPULATE PROMOTION FILTER
                // ==========================================

                analyticsPromotionFilter.innerHTML =
                    '<option value="all">All Promotions</option>';

                analyticsPromotions.forEach(function(promotion) {

                    const option = document.createElement("option");

                    option.value = promotion.id;
                    option.textContent = promotion.promotionName;

                    analyticsPromotionFilter.appendChild(option);

                });


                // ==========================================
                // POPULATE BRANCH FILTER
                // ==========================================

                analyticsBranchFilter.innerHTML =
                    '<option value="all">All Branches</option>';

                analyticsBranches.forEach(function(branch) {

                    const option = document.createElement("option");

                    option.value = branch.id;
                    option.textContent = branch.branchName;

                    analyticsBranchFilter.appendChild(option);

                });


                // ==========================================
                // ANALYTICS FILTER EVENTS
                // ==========================================

                analyticsPromotionFilter.onchange = displayAnalytics;
                analyticsBranchFilter.onchange = displayAnalytics;


                // DISPLAY ANALYTICS AFTER DATA HAS LOADED

                displayAnalytics();

                console.log("Analytics data loaded successfully.");

            } catch (error) {

                console.error("Analytics loading error:", error);

                registrationAnalytics.textContent =
                    "Could not load analytics data: " + error.message;

            }

        }


        // ==========================================
        // GENERATE TICKETS
        // ==========================================

        async function generateTickets() {

            const promotionId =
                document.getElementById("ticketPromotionSelect").value;

            const message =
                document.getElementById("ticketGenerationMessage");

            if (!promotionId) {
                message.textContent = "Please select a promotion.";
                return;
            }

            message.textContent = "Preparing ticket generation...";

            try {

                const promotionRef = doc(
                    db,
                    "sellers",
                    user.uid,
                    "promotions",
                    promotionId
                );

                const promotionSnap = await getDoc(promotionRef);

                if (!promotionSnap.exists()) {
                    message.textContent = "Promotion not found.";
                    return;
                }

                const promotion = promotionSnap.data();

                console.log("Promotion data:", promotion);
                console.log("Starting time:", promotion.startingTime);
                console.log("Ending time:", promotion.endingTime);

                const deadline = new Date(
                    promotion.registrationDeadline
                );

                if (new Date() < deadline) {

                    message.textContent =
                        "Registration is still open. Tickets cannot be generated yet.";

                    return;
                }

                message.textContent =
                    "Loading registrations and preparing groups...";

                const registrations = await getPromotionRegistrations(
                    user.uid,
                    promotionId
                );

                if (registrations.length === 0) {

                    message.textContent =
                        "No customers have registered.";

                    return;
                }

                const schedule = scheduleRegistrationsByBranch(
                    registrations,
                    promotion
                );

                let newTickets = 0;
                let alreadyAssigned = 0;
                let unassigned = 0;

                for (const branchResult of schedule) {

                    unassigned +=
                        branchResult.unassignedCustomers.length;

                    for (const assignment of branchResult.assignments) {

                        const customer = assignment.customer;
const ticketData = {
    sellerId: user.uid,
    promotionId: promotionId,
    customerId: customer.customerId,
    registrationId: customer.id,
    fullName: customer.fullName,
    email: customer.email,
    branchId: branchResult.branchId,
    groupNumber: assignment.groupNumber,
    serviceStart: assignment.serviceStart,
    serviceEnd: assignment.serviceEnd,
    arrivalTime: assignment.arrivalTime,
    status: "awaiting",
    createdAt: serverTimestamp()
};
                        const result = await saveUniqueTicket(
                            user.uid,
                            promotionId,
                            customer.id,
                            ticketData
                        );

                        if (result.saved) {
                            newTickets++;
                        } else if (result.alreadyAssigned) {
                            alreadyAssigned++;
                        }

                    }

                }

                message.textContent =
                    "Ticket generation completed! New tickets: " +
                    newTickets +
                    ". Already assigned: " +
                    alreadyAssigned +
                    ". Unassigned customers: " +
                    unassigned +
                    ".";

                // Refresh analytics after ticket generation.

                await loadAnalyticsData();

            } catch (error) {

                console.error("Ticket generation error:", error);

                message.textContent =
                    "Could not generate tickets: " + error.message;

            }

        }


        const generateTicketsButton =
            document.getElementById("generateTicketsBtn");

        if (generateTicketsButton) {

            generateTicketsButton.addEventListener(
                "click",
                generateTickets
            );

        }


        // ==========================================
        // LOAD DASHBOARD DATA
        // ==========================================

        await loadBranches();

        await loadBranchCheckboxes();

        await loadPromotions();

        await loadRegistrations();

        await loadTicketPromotionOptions(user.uid);

        await loadAnalyticsData();


    } catch (error) {

        console.error("Dashboard error:", error);

        alert(
            "Something went wrong. Please refresh and try again."
        );

    }

});


// ==========================================
// GET REGISTRATIONS FOR A PROMOTION
// ==========================================

async function getPromotionRegistrations(sellerId, promotionId) {

    try {

        const registrationsRef = collection(db, "registrations");

        const q = query(
            registrationsRef,
            where("promotionId", "==", promotionId),
            where("sellerId", "==", sellerId),
            orderBy("registeredAt", "asc")
        );

        const snapshot = await getDocs(q);

        const registrations = [];

        snapshot.forEach(function(docSnapshot) {

            registrations.push({
                id: docSnapshot.id,
                ...docSnapshot.data()
            });

        });

        return registrations;

    } catch (error) {

        console.error(
            "Could not retrieve promotion registrations:",
            error
        );

        throw error;

    }

}


// ==========================================
// RESERVE A UNIQUE TICKET NUMBER
// ==========================================

async function saveUniqueTicket(
    sellerId,
    promotionId,
    registrationId,
    ticketData
) {

    const ticketsRef = collection(
        db,
        "sellers",
        sellerId,
        "promotions",
        promotionId,
        "tickets"
    );

    const ticketAssignmentRef = doc(
        db,
        "sellers",
        sellerId,
        "promotions",
        promotionId,
        "ticketAssignments",
        registrationId
    );

    for (let attempt = 0; attempt < 20; attempt++) {

        const ticketNumber = generateTicketNumber();

        const ticketRef = doc(ticketsRef, ticketNumber);

        const result = await runTransaction(
            db,
            async function(transaction) {

                // CHECK WHETHER THIS CUSTOMER ALREADY HAS A TICKET

                const assignmentSnap =
                    await transaction.get(ticketAssignmentRef);

                if (assignmentSnap.exists()) {

                    return {
                        saved: false,
                        alreadyAssigned: true,
                        ticketNumber:
                            assignmentSnap.data().ticketNumber
                    };

                }


                // CHECK WHETHER THE GENERATED TICKET NUMBER IS TAKEN

                const ticketSnap =
                    await transaction.get(ticketRef);

                if (ticketSnap.exists()) {

                    return {
                        saved: false,
                        alreadyAssigned: false
                    };

                }


                // SAVE THE TICKET

                transaction.set(ticketRef, {
                    ...ticketData,
                    registrationId: registrationId,
                    ticketNumber: ticketNumber
                });


                // SAVE THE CUSTOMER'S PERMANENT ASSIGNMENT

                transaction.set(ticketAssignmentRef, {
                    registrationId: registrationId,
                    customerId: ticketData.customerId,
                    ticketNumber: ticketNumber,
                    branchId: ticketData.branchId,
                    groupNumber: ticketData.groupNumber,
                    createdAt: serverTimestamp()
                });

                return {
                    saved: true,
                    alreadyAssigned: false,
                    ticketNumber: ticketNumber
                };

            }
        );

        if (result.alreadyAssigned) {
            return result;
        }

        if (result.saved) {
            return result;
        }

    }

    throw new Error(
        "Could not generate a unique ticket number after 20 attempts."
    );

}


// ==========================================
// LOAD PROMOTIONS FOR TICKET GENERATION
// ==========================================

async function loadTicketPromotionOptions(sellerId) {

    const select = document.getElementById(
        "ticketPromotionSelect"
    );

    select.innerHTML =
        '<option value="">Select a promotion</option>';

    try {

        const promotionsRef = collection(
            db,
            "sellers",
            sellerId,
            "promotions"
        );

        const snapshot = await getDocs(promotionsRef);

        snapshot.forEach(function(promotionDoc) {

            const promotion = promotionDoc.data();

            const option = document.createElement("option");

            option.value = promotionDoc.id;

            option.textContent =
                promotion.promotionName + " (" +
                promotion.promoID + ")";

            select.appendChild(option);

        });

    } catch (error) {

        console.error(
            "Could not load promotions:",
            error
        );

        document.getElementById(
            "ticketGenerationMessage"
        ).textContent =
            "Could not load promotions.";

    }

}
