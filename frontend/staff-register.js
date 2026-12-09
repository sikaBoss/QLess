
import { auth, db, staffAuth } from "./firebase.js";

import {
    onAuthStateChanged,
    createUserWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    doc,
    getDoc,
    collection,
    getDocs,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


// ==========================================
// HTML ELEMENTS
// ==========================================

const staffRegisterForm =
    document.getElementById("staffRegisterForm");

const staffName =
    document.getElementById("staffName");

const staffEmail =
    document.getElementById("staffEmail");

const staffPassword =
    document.getElementById("staffPassword");

const staffBranch =
    document.getElementById("staffBranch");

const sellerAccountInfo =
    document.getElementById("sellerAccountInfo");

const registerBtn =
    document.getElementById("registerBtn");

const registerMessage =
    document.getElementById("registerMessage");

let currentSeller = null;


// ==========================================
// LOAD SELLER AND VERIFY ROLE
// ==========================================

onAuthStateChanged(auth, async function(user) {

    if (!user) {

        sellerAccountInfo.textContent =
            "Please sign in as a seller first.";

        registerBtn.disabled = true;

        return;
    }

    try {

        const sellerRef = doc(db, "sellers", user.uid);

        const sellerSnap = await getDoc(sellerRef);

        if (!sellerSnap.exists() ||
            sellerSnap.data().role !== "seller") {

            sellerAccountInfo.textContent =
                "Only sellers can create staff accounts.";

            registerBtn.disabled = true;

            return;
        }

        currentSeller = user;

        sellerAccountInfo.textContent =
            user.email || "Verified seller";

        await loadSellerBranches(user.uid);

    } catch (error) {

        console.error("Seller verification error:", error);

        sellerAccountInfo.textContent =
            "Could not verify seller account.";

        registerBtn.disabled = true;

    }

});


// ==========================================
// LOAD SELLER BRANCHES
// ==========================================

async function loadSellerBranches(sellerId) {

    try {

        staffBranch.innerHTML =
            '<option value="">Select a branch</option>';

        const branchesRef = collection(
            db,
            "sellers",
            sellerId,
            "branches"
        );

        const branchSnapshot = await getDocs(branchesRef);

        if (branchSnapshot.empty) {

            staffBranch.innerHTML =
                '<option value="">No branches available</option>';

            registerBtn.disabled = true;

            return;
        }

        branchSnapshot.forEach(function(branchDoc) {

            const branch = branchDoc.data();

            const option = document.createElement("option");

            option.value = branchDoc.id;

            option.textContent = branch.branchName;

            staffBranch.appendChild(option);

        });

        registerBtn.disabled = false;

    } catch (error) {

        console.error("Branch loading error:", error);

        staffBranch.innerHTML =
            '<option value="">Could not load branches</option>';

        registerBtn.disabled = true;

    }

}


// ==========================================
// REGISTER STAFF ACCOUNT
// ==========================================

staffRegisterForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    if (!currentSeller) {

        registerMessage.textContent =
            "Please sign in as a seller first.";

        return;
    }

    const fullName = staffName.value.trim();

    const email = staffEmail.value.trim();

    const password = staffPassword.value;

    const branchId = staffBranch.value;

    if (!fullName || !email || !password || !branchId) {

        registerMessage.textContent =
            "Please complete all fields.";

        return;
    }

    registerBtn.disabled = true;

    registerMessage.textContent =
        "Creating staff account...";

    let staffCredential = null;

    try {

        // Verify the selected branch belongs to this seller.

        const branchRef = doc(
            db,
            "sellers",
            currentSeller.uid,
            "branches",
            branchId
        );

        const branchSnap = await getDoc(branchRef);

        if (!branchSnap.exists()) {
            throw new Error("Selected branch was not found.");
        }

        const branchName =
            branchSnap.data().branchName;

        // Create staff account using secondary authentication.

        const result = await createUserWithEmailAndPassword(
            staffAuth,
            email,
            password
        );

        staffCredential = result.user;

        // Save staff profile in Firestore.

        await setDoc(
            doc(db, "staffProfiles", staffCredential.uid),
            {
                staffId: staffCredential.uid,
                staffName: fullName,
                email: email,
                sellerId: currentSeller.uid,
                branchId: branchId,
                branchName: branchName,
                role: "staff",
                createdAt: serverTimestamp()
            }
        );

        // Sign out only the secondary staff authentication.

        await signOut(staffAuth);

        registerMessage.textContent =
            "Staff account created successfully!";

        staffRegisterForm.reset();

        await loadSellerBranches(currentSeller.uid);

    } catch (error) {

        console.error("Staff registration error:", error);

        registerMessage.textContent =
            "Could not create staff account: " + error.message;

        // Clear the secondary session if creation succeeded
        // but saving the staff profile failed.

        if (staffAuth.currentUser) {

            await signOut(staffAuth);

        }

    } finally {

        registerBtn.disabled = false;

    }

});
