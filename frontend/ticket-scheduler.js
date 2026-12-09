
// ==========================================
// QLESS - TICKET SCHEDULER
// ==========================================

export function generateGroupSchedule(promotion) {

    const {
        startingTime,
        endingTime,
        hoursPerGroup,
        includeBreak,
        breakDuration,
        breakFrequency,
        groupsBeforeBreak,
        arrivalMinutesBefore
    } = promotion;


    // ==========================================
    // VALIDATE PROMOTION SETTINGS
    // ==========================================

    const start = new Date(startingTime);
    const end = new Date(endingTime);

    if (
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime()) ||
        end <= start
    ) {
        throw new Error("Invalid promotion service times.");
    }

    if (
        !Number.isFinite(hoursPerGroup) ||
        hoursPerGroup <= 0
    ) {
        throw new Error("Invalid hours per group.");
    }

    if (
        ![10, 20, 30].includes(arrivalMinutesBefore ?? 20)
    ) {
        throw new Error("Invalid customer arrival setting.");
    }

    if (
        includeBreak &&
        (
            !Number.isFinite(breakDuration) ||
            breakDuration < 1
        )
    ) {
        throw new Error("Invalid break duration.");
    }

    if (
        includeBreak &&
        breakFrequency === "afterGroups" &&
        (
            !Number.isInteger(groupsBeforeBreak) ||
            groupsBeforeBreak < 2
        )
    ) {
        throw new Error("Invalid groups before break.");
    }


    // ==========================================
    // CONVERT DURATIONS TO MILLISECONDS
    // ==========================================

    const groupDuration =
        hoursPerGroup * 60 * 60 * 1000;

    const breakTime = includeBreak
        ? breakDuration * 60 * 1000
        : 0;

    const arrivalOffset =
        (arrivalMinutesBefore ?? 20) * 60 * 1000;


    // ==========================================
    // GENERATE GROUP SCHEDULE
    // ==========================================

    const groups = [];

    let currentTime = start.getTime();

    let groupNumber = 1;

    while (true) {

        const serviceStart = currentTime;

        const serviceEnd =
            serviceStart + groupDuration;

        // Only prevent a group from starting at or after closing time.

if (serviceStart >= end.getTime()) {
    break;
}

        const arrivalTime =
            serviceStart - arrivalOffset;

        groups.push({

            groupNumber: groupNumber,

            serviceStart: new Date(serviceStart),

            serviceEnd: new Date(serviceEnd),

            arrivalTime: new Date(arrivalTime)

        });


        // ==========================================
        // CALCULATE NEXT GROUP START
        // ==========================================

        let shouldTakeBreak = false;

        if (includeBreak) {

            if (breakFrequency === "everyGroup") {

                shouldTakeBreak = true;

            } else if (
                breakFrequency === "afterGroups"
            ) {

                shouldTakeBreak =
                    groupNumber % groupsBeforeBreak === 0;

            }

        }

        currentTime = serviceEnd;

        if (shouldTakeBreak) {

            currentTime += breakTime;

        }

        groupNumber++;

    }


    return groups;

}


// ==========================================
// ASSIGN CUSTOMERS TO GROUPS
// ==========================================

export function assignCustomersToGroups(
    customers,
    groups,
    customersPerGroup
) {

    if (
        !Number.isInteger(customersPerGroup) ||
        customersPerGroup < 1
    ) {
        throw new Error("Invalid customers per group.");
    }

    const assignments = [];

    const unassignedCustomers = [];

    let customerIndex = 0;

    for (const group of groups) {

        for (
            let i = 0;
            i < customersPerGroup;
            i++
        ) {

            if (customerIndex >= customers.length) {
                break;
            }

            assignments.push({

                customer: customers[customerIndex],

                groupNumber: group.groupNumber,

                serviceStart: group.serviceStart,

                serviceEnd: group.serviceEnd,

                arrivalTime: group.arrivalTime

            });

            customerIndex++;

        }

    }


    // Customers who cannot fit into the schedule.

    for (
        let i = customerIndex;
        i < customers.length;
        i++
    ) {

        unassignedCustomers.push(customers[i]);

    }


    return {

        assignments,

        unassignedCustomers

    };

}

// ==========================================
// SCHEDULE CUSTOMERS SEPARATELY BY BRANCH
// ==========================================

export function scheduleRegistrationsByBranch(
    registrations,
    promotion
) {
    const branchResults = [];

    // Get all participating branches
    for (const branchId of promotion.branchIds) {

        // Get only customers registered for this branch
        const branchCustomers = registrations.filter(
            customer => customer.branchId === branchId
        );

        // Arrange customers in First-Come, First-Served order
        branchCustomers.sort((a, b) => {

    const timeA = a.registeredAt?.toMillis?.() ?? 0;
    const timeB = b.registeredAt?.toMillis?.() ?? 0;

    return timeA - timeB;
});

        // Generate an independent schedule for this branch
        const groups = generateGroupSchedule(promotion);

        // Assign customers to this branch's groups
        const result = assignCustomersToGroups(
            branchCustomers,
            groups,
            promotion.customersPerGroup
        );

        branchResults.push({
            branchId: branchId,
            totalRegistrations: branchCustomers.length,
            assignments: result.assignments,
            unassignedCustomers: result.unassignedCustomers
        });
    }

    return branchResults;
}

// ==========================================
// GENERATE FIVE-CHARACTER TICKET NUMBER
// ==========================================

export function generateTicketNumber() {

    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const digits = "0123456789";

    const characters = [];

    // Generate exactly 3 letters
    for (let i = 0; i < 3; i++) {

        const index = Math.floor(
            Math.random() * letters.length
        );

        characters.push(letters[index]);
    }

    // Generate exactly 2 digits
    for (let i = 0; i < 2; i++) {

        const index = Math.floor(
            Math.random() * digits.length
        );

        characters.push(digits[index]);
    }

    // Mix the letters and digits
    for (let i = characters.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [characters[i], characters[j]] =
            [characters[j], characters[i]];
    }

    return characters.join("");
}