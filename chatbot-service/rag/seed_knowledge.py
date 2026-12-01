"""Admin-curated seed knowledge documents for Scooby Kitchen RAG pipeline."""

SEED_DOCUMENTS = [
    {
        "id": "doc_policy_returns",
        "title": "Scooby Kitchen Return & Refund Policy",
        "category": "store_policy",
        "content": (
            "Scooby Kitchen Return and Refund Policy:\n"
            "1. Eligibility: Products can be returned within 7 days of delivery.\n"
            "2. Condition: Items must be unopened, unused, and in their original sealed packaging.\n"
            "3. Non-Returnable Items: Opened food bags, perishable treats, and custom prescription medications cannot be returned for pet safety and hygiene reasons.\n"
            "4. Damaged or Defective Items: If an item arrives damaged, defective, or incorrect, please notify support within 48 hours for an immediate free replacement or full refund.\n"
            "5. Processing Time: Approved refunds are credited back to your original payment method within 3 to 5 business days."
        ),
    },
    {
        "id": "doc_policy_consultations",
        "title": "Scooby Kitchen Veterinary Consultation Rules",
        "category": "clinic_policy",
        "content": (
            "Scooby Kitchen Online Veterinary Consultation Rules:\n"
            "1. Booking: Customers can book online video consultations with verified licensed veterinarians.\n"
            "2. Cancellation: Consultations can be cancelled up to 2 hours before the scheduled appointment time for a 100% refund.\n"
            "3. Emergency Warning: Online consultations are for non-emergency guidance only. If your pet is experiencing severe bleeding, difficulty breathing, seizures, loss of consciousness, or poisoning, visit an emergency veterinary hospital immediately."
        ),
    },
    {
        "id": "doc_care_dog_nutrition",
        "title": "Dog Nutrition & Diet Guidance",
        "category": "pet_care",
        "content": (
            "Dog Nutrition & Healthy Diet Tips:\n"
            "1. Balanced Diet: Adult dogs require high-quality animal proteins, essential fatty acids (Omega-3 and Omega-6), digestible carbohydrates, and balanced vitamins/minerals.\n"
            "2. Foods to Avoid (Toxic for Dogs): Chocolate, grapes, raisins, onions, garlic, xylitol artificial sweetener, macadamia nuts, and caffeine.\n"
            "3. Portion Control: Feed your dog according to body weight, activity level, and vet advice to prevent canine obesity."
        ),
    },
    {
        "id": "doc_care_cat_hydration",
        "title": "Cat Care & Feline Hydration Guide",
        "category": "pet_care",
        "content": (
            "Cat Care & Feline Health Tips:\n"
            "1. Hydration: Cats naturally have a low thirst drive. Feeding wet canned food and using circulating water fountains helps prevent urinary tract infections (UTI) and kidney disease.\n"
            "2. Essential Nutrients: Cats are obligate carnivores and require taurine in their daily diet for heart and vision health.\n"
            "3. Litter Box Maintenance: Keep one litter box per cat plus one extra in quiet, accessible locations."
        ),
    },
    # app_howto: how the Hearth & One app itself works, screen by screen -- added
    # after discovering Bravo AI had nothing to ground "how do I..." questions
    # in (the FAQ cache/RAG index only ever held store policy + pet-care
    # content, never app-usage instructions), so every such question fell
    # through to the generic "I don't have specific official information"
    # fallback. See scripts/ingest_app_howto.py for pushing these into Pinecone.
    {
        "id": "doc_howto_register_pet",
        "title": "How to Register and Manage a Pet Profile",
        "category": "app_howto",
        "content": (
            "How to Add or Register a Pet in the Hearth & One App:\n"
            "1. Open the Pets tab from the bottom navigation (labeled 'KYP').\n"
            "2. Tap 'Register Pet' (shown as a '+' button in the header once you already have a pet, "
            "or as the main 'Register Pet' button on the empty state if you have none yet).\n"
            "3. Fill in the pet's name, species, breed, gender, weight, and date of birth, then save.\n"
            "4. Alternatively, tap 'Scan with AI Pet Vision' and take or upload a photo of your dog -- "
            "it automatically detects the breed and pre-fills the registration form for you.\n"
            "5. You can register multiple pets. Switch which one is the 'Active Companion' from the "
            "Pets tab -- this is the pet the Kitchen recipes, Meal Planner portions, and Bravo AI's "
            "answers are tailored to.\n"
            "6. To edit an existing pet's details, open its profile from the Pets tab and use the edit option."
        ),
    },
    {
        "id": "doc_howto_health_records_prescriptions",
        "title": "How Pet Health Records and Prescriptions Are Added",
        "category": "app_howto",
        "content": (
            "How Prescriptions, Diagnoses, and Health Records Get Added to a Pet's Profile:\n"
            "Pet owners cannot manually type in a prescription, diagnosis, or treatment note themselves -- "
            "these are added by a licensed veterinarian, not typed in by the pet owner. "
            "To get a new health record or prescription added for your pet:\n"
            "1. Go to the Consult tab (labeled 'LYV' -- Locate Your Vet) and book a video consultation "
            "with a veterinarian.\n"
            "2. Join the video call at the scheduled time.\n"
            "3. During or shortly after the call, the vet records their diagnosis, treatment plan, and "
            "any prescribed medications on their end.\n"
            "4. That entry automatically syncs into your pet's Health Diary, visible on the Pets tab, "
            "usually within moments of the consultation ending -- no separate upload step needed from you.\n"
            "You can view (but not directly edit) your pet's full health record history -- diagnosis, "
            "treatment, medications, and notes -- from its profile on the Pets tab at any time."
        ),
    },
    {
        "id": "doc_howto_vaccinations",
        "title": "How Vaccination Tracking Works",
        "category": "app_howto",
        "content": (
            "How Vaccination Tracking Works in the App:\n"
            "1. On the Pets tab, with vaccinations enabled for your account, a 'Vaccinations' card appears "
            "on your pet's profile.\n"
            "2. Tapping it opens that pet's vaccination schedule and history.\n"
            "3. Vaccination entries are recorded by a veterinarian (typically during a consultation) and "
            "sync automatically into this history, the same way health records and prescriptions do.\n"
            "4. If you don't see a Vaccinations card, this feature may not yet be enabled for your account."
        ),
    },
    {
        "id": "doc_howto_vet_consultation",
        "title": "How to Book a Vet Video Consultation",
        "category": "app_howto",
        "content": (
            "How to Book a Video Consultation with a Veterinarian:\n"
            "1. Open the Consult tab from the bottom navigation (labeled 'LYV' -- Locate Your Vet).\n"
            "2. Browse available veterinarians by specialization and check their schedules.\n"
            "3. Pick an available time slot and pay the consultation fee through Razorpay.\n"
            "4. Your booking appears under your upcoming consultations; you can join the video call "
            "directly from there once it's within the scheduled window.\n"
            "5. Cancelling: you can cancel up to 2 hours before the scheduled time for a full refund.\n"
            "6. Online consultations are for non-emergency guidance only -- for severe bleeding, "
            "difficulty breathing, seizures, loss of consciousness, or poisoning, go to an emergency "
            "veterinary hospital immediately instead of booking a video call."
        ),
    },
    {
        "id": "doc_howto_shop_and_meal_planner",
        "title": "How to Order Pet Meals and Use the Meal Planner",
        "category": "app_howto",
        "content": (
            "How to Order Food from the Shop (Kitchen) and Use the Meal Planner:\n"
            "1. Open the Shop tab to browse packed, frozen pet meals by category, and add items to your cart.\n"
            "2. Use the Meal Planner to get a recommended product and portion size tailored to your "
            "registered pet's weight, age, and breed -- tap 'Add to Bowl' to add the recommendation "
            "straight to your cart.\n"
            "3. From the Cart, review your items, add a delivery address, and complete payment through "
            "Razorpay to place the order."
        ),
    },
    {
        "id": "doc_howto_orders",
        "title": "How to Track Orders",
        "category": "app_howto",
        "content": (
            "How to Track an Order:\n"
            "1. Open the Orders tab to see every order you've placed, each with a status badge "
            "(e.g. confirmed, delivered, cancelled).\n"
            "2. Tap 'Track & View Details' on any order to see its full status history and item details."
        ),
    },
    {
        "id": "doc_howto_support",
        "title": "How to Contact Support",
        "category": "app_howto",
        "content": (
            "How to Get Help from Support:\n"
            "1. Open the Profile tab from the bottom navigation.\n"
            "2. Tap 'Support' in the menu and raise a new support ticket describing your issue.\n"
            "3. You can track your ticket's status and reply to it from the same Support screen until "
            "it's resolved."
        ),
    },
]
