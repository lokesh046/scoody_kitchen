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
    # breed_guide: original-wording breed-care profiles, written from facts verified
    # via web search against authorized public sources (Wikipedia, AKC, PetMD, VCA
    # Hospitals, Purina, Royal Canin, PDSA, The Kennel Club, Chewy, Dogster, WebMD
    # Pets, Orvis, embracepetinsurance.com, VetCompass/RVC) -- never copied from a
    # single source. Deliberately NOT built from the "Complete Dog Breed Book" PDF
    # the user initially offered, which came from an unauthorized ebook site.
    # Ingest/update via scripts/ingest_seed_docs.py breed_guide.
    {
        "id": "doc_breed_labrador_retriever",
        "title": "Labrador Retriever Breed Guide",
        "category": "breed_guide",
        "content": (
            "Labrador Retrievers are large dogs, with males typically weighing 29-36 kg and "
            "females 25-32 kg, standing around 55-57 cm tall. They are famously friendly and "
            "outgoing, affectionate with children, strangers, and other pets alike, and they "
            "thrive on being included in family life rather than left alone for long stretches. "
            "This is a high-energy working breed: most Labs need at least an hour of vigorous "
            "exercise a day, and some sources recommend closer to two hours for younger or "
            "working-line dogs, both to burn energy and to help control their well-known "
            "tendency to overeat and gain weight. Their short double coat sheds year-round and "
            "needs only weekly brushing, with heavier shedding during seasonal coat blows. "
            "The breed's biggest health concern is hip dysplasia, an inherited malformation of "
            "the hip joint that can cause pain and early arthritis, sometimes showing signs by "
            "4 months of age; elbow dysplasia is also common. Progressive retinal atrophy, an "
            "inherited condition that leads to blindness, is another known issue, along with a "
            "general predisposition to obesity and a somewhat elevated cancer risk compared to "
            "some other breeds. Because keeping a Lab lean significantly reduces joint strain, "
            "portion control and regular exercise matter more for this breed than most. Buying "
            "from a breeder who has hip, elbow, and eye health-tested the parents substantially "
            "lowers the odds of these inherited conditions. With good care, Labrador Retrievers "
            "typically live around 11-13 years, though estimates range up to 14."
        ),
    },
    {
        "id": "doc_breed_golden_retriever",
        "title": "Golden Retriever Breed Guide",
        "category": "breed_guide",
        "content": (
            "Golden Retrievers are large, friendly, highly trainable dogs that are often "
            "recommended as a good first dog for new owners. They need a substantial amount of "
            "exercise -- most guidance falls in the range of one to two hours a day -- and tend "
            "to develop boredom-driven behavior problems if under-exercised. Their dense, "
            "water-resistant double coat sheds moderately all year with much heavier shedding "
            "during seasonal changes, so brushing several times a week (daily during a heavy "
            "shed) keeps mats and loose hair under control; occasional bathing is enough "
            "otherwise. Golden Retrievers are also one of the breeds specifically named by the "
            "AKC as predisposed to ear infections, because their floppy ears trap moisture and "
            "bacteria against the ear canal, so routine ear cleaning and drying after baths or "
            "swims matters. Health-wise, this breed carries a genuinely elevated cancer risk -- "
            "hemangiosarcoma and lymphoma are both well-documented concerns in Goldens -- "
            "alongside hip dysplasia, other joint problems, heart disease, eye disease, and skin "
            "allergies. Because several of these conditions can shorten a dog's life "
            "significantly, regular veterinary checkups and screening are especially worthwhile "
            "for this breed. Reported lifespans vary by source, generally landing somewhere "
            "between 10 and 14 years."
        ),
    },
    {
        "id": "doc_breed_german_shepherd",
        "title": "German Shepherd Breed Guide",
        "category": "breed_guide",
        "content": (
            "German Shepherds are large, intelligent working dogs whose temperament can range "
            "from calm and patient to playful and high-drive depending on the individual dog and "
            "its line -- breed alone only explains a modest share of any dog's behavior. They "
            "need substantial daily exercise, generally one to two hours, and are prone to "
            "anxiety or destructive behavior when under-stimulated both physically and mentally. "
            "Their double coat sheds noticeably, with two heavier seasonal sheds each year "
            "(typically spring and fall), so brushing several times a week is recommended. Hip "
            "dysplasia is a major concern in this breed -- data from the Canine Health "
            "Information Center suggests roughly 20% of German Shepherds are affected -- and "
            "elbow dysplasia is also common. Degenerative myelopathy, a progressive disease that "
            "gradually paralyzes the hind legs later in life, is another well-known breed-linked "
            "condition. German Shepherds are also a deep-chested breed at real risk of bloat "
            "(gastric dilatation-volvulus, a life-threatening twisting of the stomach); feeding "
            "smaller, more frequent meals rather than one large meal is commonly recommended to "
            "reduce that risk. Epilepsy and pituitary dwarfism are also reported in the breed. "
            "Because so many of these conditions are hereditary, choosing a breeder who screens "
            "parent dogs for hips, elbows, and other known issues matters more for this breed "
            "than most. Lifespan estimates vary widely by source, from roughly 7-10 years up to "
            "12-14 years with good care and nutrition."
        ),
    },
    {
        "id": "doc_breed_beagle",
        "title": "Beagle Breed Guide",
        "category": "breed_guide",
        "content": (
            "Beagles are medium-sized scent hounds known for being cheerful, affectionate, "
            "curious, and notably vocal -- a bored Beagle is prone to constant barking or "
            "howling, digging, and escape attempts. They need a good amount of daily exercise, "
            "generally around one to two hours, and are prone to overeating and weight gain, so "
            "regular activity also helps manage their appetite. Grooming is low-maintenance: a "
            "weekly brush to remove loose hair is usually enough, though regular bathing helps "
            "with the stronger body odor hound breeds are known for. Beagles' long, floppy ears "
            "are a genuine health factor, not just a cosmetic trait -- a UK veterinary (VetCompass) "
            "study found Beagles have meaningfully higher odds of ear infections than crossbred "
            "dogs, and the AKC specifically names Beagles among breeds prone to ear infections "
            "because their ear flaps trap moisture and bacteria against the canal; ear mites are "
            "also a particular risk for the breed. Keeping ears clean and dry, especially after "
            "baths, is worthwhile preventive care. Beyond that, Beagles are prone to epilepsy "
            "(a seizure disorder), intervertebral disc disease, allergies, hypothyroidism, hip "
            "dysplasia, and cherry eye, along with age-related eye problems. Despite this list, "
            "Beagles are generally considered a fairly healthy, long-lived breed, with reported "
            "lifespans of roughly 10-15 years."
        ),
    },
    {
        "id": "doc_breed_pug",
        "title": "Pug Breed Guide",
        "category": "breed_guide",
        "content": (
            "Pugs are small, friendly, easily excitable dogs that are generally quick to train "
            "and sociable with people and other pets. Their exercise needs are modest -- "
            "roughly 20-60 minutes a day depending on the source -- and overdoing it is a real "
            "risk for this breed, not just a minor caution: Pugs can overheat or struggle to "
            "breathe if exercised too hard, especially in warm weather. Coat care is light "
            "(weekly brushing, occasional baths), though Pugs do shed a moderate-to-high amount "
            "despite their short fur, and the skin folds on their face need regular cleaning to "
            "prevent infection. The defining health issue for this breed is its flat-faced "
            "(brachycephalic) anatomy: a short muzzle, narrow nostrils, and narrow airways -- "
            "often combined with an elongated soft palate -- make breathing difficult even at "
            "rest, a condition known as brachycephalic obstructive airway syndrome (BOAS). Signs "
            "include snoring, sleep apnea, poor exercise tolerance, and frequent gagging or "
            "vomiting. Heat is especially dangerous for Pugs, since their anatomy already makes "
            "cooling down difficult, and carrying extra weight makes both the breathing problems "
            "and heatstroke risk worse -- so keeping a Pug lean is unusually important for this "
            "breed specifically. Eye problems, skin-fold infections, ear infections, dental "
            "disease, and collapsed trachea are also commonly reported. Choosing a breeder who "
            "screens for breathing and other health issues matters a great deal here, since "
            "decades of breeding purely for facial appearance have made these problems "
            "widespread in the breed. Reported lifespans generally fall between 12 and 15 years."
        ),
    },
    {
        "id": "doc_breed_shih_tzu",
        "title": "Shih Tzu Breed Guide",
        "category": "breed_guide",
        "content": (
            "Shih Tzus are small, affectionate, people-oriented dogs that are generally easy "
            "to live with temperamentally, though they will still bark to alert their owner to "
            "something new. Their exercise needs are low to moderate, roughly 30-60 minutes a "
            "day depending on age and health, and they tolerate heat and cold poorly, so "
            "exercise should be planned around the weather rather than a fixed routine. Coat "
            "care is the real time commitment with this breed: a long coat needs weekly "
            "brushing and bathing at minimum, plus professional grooming every few weeks, while "
            "even a shorter, practical trim still needs brushing every other day or so to avoid "
            "mats. Like other flat-faced breeds, Shih Tzus can be affected by brachycephalic "
            "syndrome, making heat tolerance and strenuous exercise something to watch "
            "carefully. The breed is also prone to hypothyroidism, intervertebral disc disease, "
            "hip dysplasia, and a range of eye problems related to their prominent eyes and "
            "short muzzle. Dental disease is common too, since a small jaw crowds the teeth; "
            "dental chews and regular brushing are commonly recommended. Despite this list, Shih "
            "Tzus are generally considered a fairly healthy breed overall, and most sources "
            "report an unusually long lifespan for a dog -- typically 10-18 years."
        ),
    },
    {
        "id": "doc_breed_rottweiler",
        "title": "Rottweiler Breed Guide",
        "category": "breed_guide",
        "content": (
            "Rottweilers are large, powerful dogs whose temperament ranges widely by individual "
            "and line, from playful and friendly with almost everyone to reserved, one-person "
            "dogs -- consistent structure, training, and socialization from an early age make a "
            "real difference. They need a lot of exercise, generally 1.5-2+ hours a day of "
            "vigorous activity. Their short coat sheds but needs only a weekly brush with a "
            "firm bristle brush, making grooming fairly low-maintenance for the breed's size. "
            "Health-wise, Rottweilers are a deep-chested large breed at real risk of bloat "
            "(gastric dilatation-volvulus), a sudden, life-threatening twisting of the stomach "
            "often linked to eating one large meal quickly; feeding smaller meals, using a "
            "slow-feeder bowl, and avoiding heavy exercise right after eating are standard "
            "precautions. Hip and elbow dysplasia -- malformed joints that can lead to arthritis "
            "-- are also common, and screening breeding parents with X-rays is widely "
            "recommended. Cancer is a notable concern, particularly osteosarcoma (bone cancer), "
            "along with lymphoma; heart disease, eye conditions, and skin problems such as hot "
            "spots are also reported. Annual veterinary checkups and keeping the dog at a "
            "healthy weight both matter for catching these issues early. Reported lifespans "
            "cluster around 8-10 years, shorter than many breeds of similar size."
        ),
    },
    {
        "id": "doc_breed_doberman_pinscher",
        "title": "Doberman Pinscher Breed Guide",
        "category": "breed_guide",
        "content": (
            "Doberman Pinschers are large, intelligent, highly trainable dogs that bond so "
            "closely with their owners they're often nicknamed 'Velcro dogs.' They need a "
            "substantial amount of daily exercise -- roughly two hours, ideally spread across "
            "the day rather than in one block -- such as long walks, runs, or time in a securely "
            "fenced area. Their short coat needs only weekly brushing, though routine nail, "
            "teeth, and ear care still matter. The single biggest health concern for this breed "
            "is dilated cardiomyopathy (DCM), a genetic heart condition where the heart enlarges "
            "and loses its ability to pump blood efficiently -- it's reported as the most common "
            "cause of death in Dobermans, which makes periodic cardiac screening with a vet "
            "genuinely worthwhile rather than optional. Von Willebrand disease, an inherited "
            "bleeding disorder with no cure, is another breed-linked condition; affected dogs can "
            "generally live normally with appropriate precautions around injury and surgery. "
            "As a deep-chested large breed, Dobermans also carry a real risk of bloat (gastric "
            "dilatation-volvulus). Hip dysplasia, hypothyroidism, progressive retinal atrophy, "
            "and wobbler syndrome (a spinal condition affecting the neck) are also reported. "
            "Reported lifespans generally fall in the 9-13 year range depending on the source, "
            "with genetics, diet, and overall care all playing a role."
        ),
    },
    {
        "id": "doc_breed_pomeranian",
        "title": "Pomeranian Breed Guide",
        "category": "breed_guide",
        "content": (
            "Pomeranians are small dogs with outsized personalities -- lively, bold, and "
            "self-assured, often bonding especially closely with one person in the household. "
            "Their exercise needs are modest, roughly 30-60 minutes a day, and can largely be met "
            "with indoor play and short walks. Their thick double coat is the main upkeep "
            "demand: it sheds heavily and needs frequent brushing to prevent matting, which can "
            "make the breed a poor fit for allergy sufferers. Health-wise, Pomeranians are "
            "prone to tracheal collapse, a weakening and narrowing of the windpipe that causes a "
            "harsh, honking cough -- using a harness instead of a collar is strongly recommended, "
            "since pressure on the throat can make it worse. Luxating patella (a kneecap that "
            "slips out of place) is reported as the single most common health issue in the "
            "breed, with treatment ranging from weight management and medication to surgery in "
            "severe cases. Their small mouths crowd the teeth, making dental disease a common "
            "issue that benefits from regular brushing. Progressive retinal atrophy, "
            "hypothyroidism, other eye problems, and hypoglycemia in puppies are also reported. "
            "Despite this list, Pomeranians are a comparatively long-lived small breed, typically "
            "reaching 12-16 years."
        ),
    },
    {
        "id": "doc_breed_cocker_spaniel",
        "title": "Cocker Spaniel Breed Guide",
        "category": "breed_guide",
        "content": (
            "Cocker Spaniels are medium-sized, affectionate, people-pleasing dogs often "
            "recommended for first-time owners because they're trainable and adaptable, earning "
            "a reputation as a cheerful, ever-wagging-tail companion. Exercise needs are "
            "moderate, generally around an hour a day split across two walks plus some active "
            "play, though working-line dogs bred for the field may need more. Grooming is the "
            "most demanding part of owning this breed: their long, silky coat and feathered "
            "ears and legs need regular brushing, combing, and bathing, and many owners rely on "
            "professional grooming to prevent matting, even though field-type Cockers with "
            "shorter coats need somewhat less. Like other long-eared breeds, Cocker Spaniels are "
            "specifically named by the AKC among breeds prone to ear infections, since their "
            "floppy ears trap moisture and bacteria -- consistent grooming and routine ear "
            "cleaning are genuinely important preventive care here, not just cosmetic upkeep. "
            "Eye problems are also common, including cataracts, progressive retinal atrophy, and "
            "glaucoma, making regular eye exams worthwhile. Hip dysplasia is reported as well, "
            "along with weight-related issues such as arthritis, back problems, and diabetes if "
            "the dog becomes overweight. Reported lifespans generally fall around 10-14 years."
        ),
    },
    {
        "id": "doc_breed_great_dane",
        "title": "Great Dane Breed Guide",
        "category": "breed_guide",
        "content": (
            "Great Danes are giant dogs with a surprisingly gentle, affectionate temperament "
            "when well socialized -- patient and courageous rather than aggressive -- though "
            "their sheer size can be hard to manage without training. Exercise needs shift with "
            "age: puppies need their activity carefully limited since too much too soon can harm "
            "developing bones and joints, while adults generally do well with one to two hours "
            "split across the day. Coat care is light, needing only weekly-to-biweekly grooming "
            "and occasional baths, though the breed is known for heavy drooling. The single "
            "biggest health threat to Great Danes is bloat (gastric dilatation-volvulus, also "
            "called gastric torsion) -- it's described as the breed's leading cause of death, and "
            "Danes are affected more often than almost any other breed. Avoiding heavy exercise "
            "for at least an hour before and after meals, and splitting food into smaller "
            "portions rather than one large meal, are standard precautions; a dog that bloats "
            "once is very likely to bloat again, which is why some owners opt for a preventive "
            "surgery that tacks the stomach in place. Hip dysplasia, osteoarthritis, entropion "
            "(an eyelid defect), cancer, and heart disease including congestive heart failure are "
            "also reported in the breed. Because of their size and these health risks, Great "
            "Danes have a notably shorter lifespan than most dogs -- commonly cited at around "
            "7-10 years, with many considered seniors by age 7."
        ),
    },
    {
        "id": "doc_breed_siberian_husky",
        "title": "Siberian Husky Breed Guide",
        "category": "breed_guide",
        "content": (
            "Siberian Huskies are energetic, outgoing, and famously mischievous working dogs -- "
            "ignoring a command isn't unusual, and they're happiest when they have a job or "
            "regular activity to focus on. They need a lot of exercise, around two hours a day, "
            "and because of their strong instinct to run, they should only be off-leash in a "
            "securely enclosed area. Their thick double coat sheds seasonally, usually twice a "
            "year ('blowing coat'), and needs daily brushing during those periods to keep loose "
            "fur under control, though it needs much less attention the rest of the year. Hip "
            "dysplasia is the most frequently cited health concern for the breed, and eye "
            "conditions including cataracts are also reported; choosing a breeder who screens "
            "parent dogs for both is commonly recommended. Compared to many large working "
            "breeds, Huskies are generally considered a relatively healthy, long-lived breed, "
            "typically reaching 12-15 years."
        ),
    },
    {
        "id": "doc_breed_boxer",
        "title": "Boxer Breed Guide",
        "category": "breed_guide",
        "content": (
            "Boxers are playful, social, high-energy dogs that often keep puppy-like behavior "
            "well into adulthood -- affectionate and protective with their family, though their "
            "exuberant jumping means young children need to be around a trained Boxer, or the "
            "dog trained to keep all four paws down. They need substantial daily exercise -- "
            "hour-long walks, fetch, or agility-type activity -- and tend toward destructive, "
            "bored behavior if under-exercised given their size and energy. Their short coat "
            "needs minimal grooming, just occasional brushing. The breed's signature health "
            "concern is Boxer cardiomyopathy (arrhythmogenic right ventricular cardiomyopathy, "
            "or ARVC), a genetic heart condition more prevalent in Boxers than in almost any "
            "other breed; many affected dogs live symptom-free for years before it's caught, "
            "which makes periodic cardiac checks worthwhile. Boxers are also prone to several "
            "cancers, including hemangiosarcoma and lymphosarcoma, as well as hip dysplasia and "
            "thyroid problems. Their moderately shortened muzzle makes them somewhat more "
            "sensitive to heat and prone to breathing difficulty during strenuous exercise or hot "
            "weather than a typical long-muzzled breed, though they aren't as severely affected "
            "as true flat-faced breeds like Pugs or French Bulldogs. Reported lifespans generally "
            "fall around 10-12 years."
        ),
    },
    {
        "id": "doc_breed_dachshund",
        "title": "Dachshund Breed Guide",
        "category": "breed_guide",
        "content": (
            "Dachshunds are small, intelligent, independent-minded dogs -- curious, playful, and "
            "bold, with a strong prey drive that means small pets like hamsters or birds need "
            "careful, supervised introductions. Their stubborn streak can make training slower, "
            "though reward-based methods generally work well given their affectionate nature. "
            "Exercise needs are moderate, around 30-60 minutes a day for adults, but puppies need "
            "activity carefully limited since their short legs and long backs make it easy to "
            "strain developing bones; low-impact activity is recommended throughout life, with "
            "jumping and excessive strain limited. Grooming depends on coat type -- smooth coats "
            "need only an occasional wipe-down, while longhaired and wirehaired Dachshunds need "
            "more frequent brushing. The breed's defining health issue is intervertebral disc "
            "disease (IVDD), a degenerative spinal condition affecting roughly a quarter of "
            "Dachshunds at some point in their life; severity ranges from pain and numbness in "
            "milder grades to complete hind-limb paralysis and incontinence in the most severe "
            "cases, and surgery when needed can be a significant expense. Carrying extra weight "
            "meaningfully raises spinal stress for this breed specifically, so keeping a "
            "Dachshund lean matters more than for most dogs its size. Dental disease, luxating "
            "patella, cataracts, and inherited epilepsy are also reported. With good weight and "
            "back-health management, Dachshunds typically live 12-16 years, a solid lifespan for "
            "a small breed."
        ),
    },
    {
        "id": "doc_breed_french_bulldog",
        "title": "French Bulldog Breed Guide",
        "category": "breed_guide",
        "content": (
            "French Bulldogs are small, laid-back, strong-willed dogs that can be wary in new "
            "situations, though early socialization generally helps. Their exercise needs are "
            "modest -- daily walks are usually enough, and they do not handle long or strenuous "
            "outings well -- so mental stimulation like food puzzles is a useful substitute when "
            "physical activity needs to be limited. Their short coat sheds but needs only "
            "occasional brushing and bathing. Like Pugs, French Bulldogs' flat face and narrowed "
            "airway cause brachycephalic obstructive airway syndrome (BOAS), the breed's "
            "signature health problem -- it brings breathing difficulty, overheating, and poor "
            "exercise tolerance, and while surgery can help some dogs, it cannot be fully cured, "
            "which is why responsible breeders are increasingly screened for it before breeding. "
            "Spinal problems are the other major concern: French Bulldogs are at particularly "
            "high risk of intervertebral disc disease, which can cause pain, paralysis, or loss "
            "of bladder/bowel control if a disc slips; hip dysplasia and patellar luxation (a "
            "slipping kneecap) are also reported, and excess weight combined with too little "
            "exercise raises the odds of back injury. Allergies round out the breed's main known "
            "health priorities. Keeping a French Bulldog at a healthy weight is one of the most "
            "effective things an owner can do, since it reduces strain on both the back and the "
            "airway. Reported lifespans generally fall around 10-12 years."
        ),
    },
    {
        "id": "doc_breed_indian_pariah_dog",
        "title": "Indian Pariah Dog (Indie) Breed Guide",
        "category": "breed_guide",
        "content": (
            "The Indian Pariah Dog, also called the INDog or Indie, is a landrace rather than a "
            "deliberately bred breed -- it developed through natural selection over thousands of "
            "years to survive India's climate and conditions, rather than being shaped by "
            "breeders for a fixed look. Because of this, its appearance varies more than a "
            "standardized breed's, though it's typically a medium-sized dog, roughly 20-30 kg and "
            "18-25 inches tall, with a short, low-maintenance coat that needs only occasional "
            "brushing. The Kennel Club of India has published a breed standard aimed at "
            "preserving the type. Temperamentally, Indies are intelligent, loyal, and adaptable, "
            "generally sociable when raised around people, but also independent-minded and "
            "sometimes cautious with strangers -- early socialization helps bring out the "
            "breed's typically lively, confident nature rather than reticence. Like most active "
            "dogs, they need regular exercise and mental stimulation to thrive. Popular sources "
            "often describe the breed as unusually hardy with few hereditary health problems, on "
            "the reasoning that natural selection weeded out many genetic issues that "
            "deliberately bred dogs can carry -- but this claim isn't backed by rigorous "
            "veterinary studies in the sources checked here, so it's best read as a general "
            "tendency rather than a guarantee. An Indie still needs the same baseline veterinary "
            "care as any dog: core vaccinations, parasite prevention, and regular checkups. One "
            "genuine welfare concern for the breed is that interbreeding with feral and stray "
            "dog populations is gradually diluting pure Pariah lines, which is part of why "
            "adoption and preservation efforts specifically for this native breed exist."
        ),
    },
    {
        "id": "doc_breed_rajapalayam",
        "title": "Rajapalayam Breed Guide",
        "category": "breed_guide",
        "content": (
            "The Rajapalayam, also called the Polygar Hound or Indian Ghost Hound, is a tall "
            "Indian sighthound originally bred for hunting, named after a town in Tamil Nadu. "
            "Adults typically stand 25-30 inches tall, with weight estimates ranging roughly "
            "22-35 kg depending on the source. The breed is loyal and affectionate with its own "
            "family but widely described as reserved, standoffish, or even aggressive toward "
            "strangers and other dogs, so early socialization and experienced handling matter "
            "more here than with a typical family dog, and it isn't usually a good fit for homes "
            "with several other pets. As a sighthound bred for hunting, it needs a substantial "
            "amount of daily exercise and space to run. Its short coat needs only minimal "
            "grooming. The most consistently reported health concern is deafness, particularly "
            "in the breed's characteristic white-coated dogs -- a pattern also seen in several "
            "other white-coated dog breeds worldwide. Other issues mentioned across sources "
            "include skin sensitivity, hip dysplasia, cataracts and other eye problems, and "
            "bloat, though sources don't fully agree on how common or serious these are, and at "
            "least one source describes the breed as exceptionally healthy overall -- there's no "
            "large-scale veterinary study behind these breed-specific numbers the way there is "
            "for globally common breeds, so take any specific health claim with that caveat. "
            "Reported lifespan is generally 10-12 years."
        ),
    },
    {
        "id": "doc_breed_mudhol_hound",
        "title": "Mudhol Hound (Caravan Hound) Breed Guide",
        "category": "breed_guide",
        "content": (
            "The Mudhol Hound -- registered as the Caravan Hound by the Kennel Club of India, "
            "though the Indian National Kennel Club uses the name Mudhol Hound -- is a smooth-"
            "coated Indian sighthound from Mudhol, Karnataka, traditionally used for hunting. "
            "Size estimates vary by source but generally fall around 64-74 cm at the shoulder "
            "for males and somewhat less for females, with the breed typically weighing over "
            "50 lbs (23 kg) at maturity. Temperamentally, it's consistently described as "
            "reserved and watchful around strangers, but capable of being exceptionally loyal "
            "to an owner who treats it with kindness and respect; a true Caravan Hound should "
            "never be aggressive by breed standard, since that temperament doesn't suit a "
            "hunting dog, so aggression in an individual dog suggests poor socialization rather "
            "than a breed trait. It has a high energy level and needs regular, vigorous daily "
            "exercise. Grooming is minimal thanks to its short coat. One specific veterinary "
            "caution worth knowing: due to its low body-fat-to-muscle ratio (typical of "
            "sighthounds generally), the breed can be unusually sensitive to anesthesia, which "
            "is worth mentioning to a vet before any procedure requiring it. Beyond that, sources "
            "disagree on health risks -- some call the breed free of known genetic problems, "
            "while others list hip dysplasia, bloat, eye problems, and ear infections as "
            "possible concerns. There is no dedicated breed health-screening program or "
            "peer-reviewed prevalence study behind these claims, so they should be treated as "
            "general possibility rather than documented fact. Reported lifespan ranges roughly "
            "10-15 years."
        ),
    },
    {
        "id": "doc_breed_chippiparai",
        "title": "Chippiparai Breed Guide",
        "category": "breed_guide",
        "content": (
            "The Chippiparai is a medium-sized Indian sighthound associated with Tamil Nadu, "
            "historically used for hunting and as a guard dog. Size estimates vary noticeably "
            "between sources -- some put it at 20-24 inches and roughly 11-14 kg, while others "
            "describe a larger dog -- so treat any specific number as approximate rather than a "
            "settled breed standard. Temperamentally, it's consistently described as loyal, "
            "intelligent, alert, and reserved or wary around strangers, with a strong territorial "
            "instinct that makes it a capable natural guard dog; it can also be independent or "
            "mildly stubborn, which consistent training helps with. As a sighthound, it needs "
            "regular, meaningful daily exercise. Its short coat needs only minimal grooming. "
            "Most sources describe the breed as generally healthy with comparatively few "
            "inherited problems, though hip dysplasia, progressive retinal atrophy (an inherited "
            "eye condition leading to blindness), and anesthesia sensitivity (common across "
            "lean sighthound breeds) are mentioned by some sources as possible concerns. As "
            "with most native Indian breeds, there's no large-scale clinical health study behind "
            "these figures, so routine veterinary checkups matter rather than relying on the "
            "breed's general reputation for good health. Reported lifespan is typically 12-15 "
            "years, longer than many breeds of similar size."
        ),
    },
    {
        "id": "doc_breed_kombai",
        "title": "Kombai Breed Guide",
        "category": "breed_guide",
        "content": (
            "The Kombai, also called the Polygar dog, is a broad, muscular native working and "
            "guard dog from Tamil Nadu, standing roughly 50-60 cm at the shoulder with reported "
            "adult weights in the 20-32 kg range (sources vary, since the breed isn't tightly "
            "standardized). It's a powerful, athletic dog bred for guarding and hunting rather "
            "than companionship. Temperamentally, sources describe it as devoted and protective "
            "of its family but ferocious or wary toward strangers, and opinions differ on how "
            "well it does with children -- some say it can be gentle with its own family's kids, "
            "others say it's generally not considered a good fit for households with children. "
            "It's also described as intelligent but potentially difficult to train, making it "
            "better suited to an experienced owner than a first-time dog owner. It needs regular "
            "exercise and space, consistent with a working-breed temperament. Its coat is "
            "low-maintenance, though its pendant ears benefit from regular cleaning to prevent "
            "infection. Health information for this breed is thin and mostly anecdotal -- some "
            "sources call it a hardy breed with few hereditary problems, but there is very little "
            "formal veterinary research behind that claim, so it shouldn't be taken as a "
            "guarantee. Routine vaccinations, parasite prevention, and regular vet checkups are "
            "the safest baseline regardless. Reported lifespan is commonly cited around 10-12 "
            "years, though reliable data here is limited."
        ),
    },
    {
        "id": "doc_breed_rampur_greyhound",
        "title": "Rampur Greyhound Breed Guide",
        "category": "breed_guide",
        "content": (
            "The Rampur Greyhound is a large Indian sighthound, short-haired and resembling the "
            "Sloughi, usually grey-coated though a rarer black variety exists. Size estimates "
            "describe males at roughly 26-30 inches and 70-85 lbs, with females somewhat "
            "smaller. Temperament is where sources genuinely conflict: Wikipedia describes the "
            "breed as bonding strongly with its owner but aggressive toward strangers and prone "
            "to biting, which is why it's rarely kept purely as a companion dog, though some "
            "experts believe careful socialization can acclimate it to household life; several "
            "commercial breed sites instead describe it as loyal, calm, and friendly, which "
            "reads as considerably less cautious and less reliable than the more neutral source. "
            "Given that disagreement, anyone considering this breed should treat it as a "
            "dog that needs serious, experienced handling and early socialization rather than "
            "assuming it will be an easygoing companion. As a sighthound, it needs substantial "
            "daily exercise. Grooming is minimal thanks to its short coat. Specific health data "
            "is sparse -- commercial sites commonly mention hip dysplasia and bloat as general "
            "large-breed/sighthound risks, but there's no dedicated health-screening program or "
            "published prevalence study behind these figures for this breed specifically. The "
            "Indian National Kennel Club has supported Rampur Greyhound breeders in an effort to "
            "prevent the breed's decline, suggesting the population is relatively small today. "
            "Lifespan estimates are not well documented across sources; expect roughly the "
            "10-13 year range typical of large sighthounds, verified through regular veterinary "
            "care rather than assumed."
        ),
    },
    {
        "id": "doc_breed_bakharwal_dog",
        "title": "Bakharwal Dog Breed Guide",
        "category": "breed_guide",
        "content": (
            "The Bakharwal Dog is a powerful, heavy-boned livestock guardian breed from the "
            "Jammu and Kashmir region, not recognized by any major international kennel club. "
            "It's a medium-to-large or, by some descriptions, giant breed, with reported adult "
            "heights around 24-30 inches and weight estimates varying widely by source, from "
            "roughly 27-32 kg to as much as 55-65 kg -- the spread is large enough that specific "
            "figures should be treated as rough guidance rather than a settled standard. As a "
            "livestock guardian breed, it's consistently described as loyal, protective, "
            "independent-minded, and naturally wary of strangers -- a guardian temperament "
            "rather than an attack-trained one. Exercise needs are described as moderate for its "
            "size, though its working heritage means it does best with a job or purpose rather "
            "than a purely sedentary life. Coat care is relatively low-maintenance. Reported "
            "health concerns include hip dysplasia, bloat, patellar luxation (a slipping "
            "kneecap), obesity, and cryptorchidism (undescended testicles), though -- as with "
            "most native Indian breeds -- there's no dedicated breed health-screening program or "
            "peer-reviewed prevalence study behind these figures, so they represent commonly "
            "listed possibilities rather than confirmed breed-wide rates. Regular veterinary "
            "checkups matter more here precisely because the breed is under-studied. Reported "
            "lifespan is typically around 10-12 years."
        ),
    },
    {
        "id": "doc_breed_himalayan_sheepdog",
        "title": "Himalayan Sheepdog (Bhotia / Gaddi Kutta) Breed Guide",
        "category": "breed_guide",
        "content": (
            "The Himalayan Sheepdog -- also called the Bhotia or Gaddi Kutta -- is a livestock "
            "guardian breed from the Himalayan foothills stretching from eastern Nepal to "
            "Kashmir, historically used to guard shepherds' flocks and, in some accounts, "
            "Nepalese monasteries. It is not recognized as a breed by any major kennel club. "
            "Size estimates vary considerably by source: roughly 51-76 cm at the shoulder and "
            "30-45 kg in one source, versus males at 71-87 cm and 45-80 kg and females smaller "
            "in another -- a wide enough spread that it's best understood as a large, "
            "variable-sized mastiff-type dog rather than one with a tightly fixed standard. A "
            "larger regional variant exists in Bhutan, known there as the bhutia sheepdog. "
            "Temperamentally, it's a loyal, courageous guardian that is deeply territorial and "
            "wary or aloof with strangers, calm and protective with its own family and "
            "livestock, but one source specifically warns it can be aggressive and jealous "
            "around other animals, so introducing it to other pets needs care and early "
            "socialization. Its thick coat suits cold mountain climates and needs regular "
            "brushing; the breed generally does better in cool climates and homes with space "
            "than in hot lowland areas or apartments. It needs daily exercise and consistent "
            "training given its size and guardian instincts. Health information is thin: "
            "hip and elbow dysplasia, patellar luxation, obesity, and bloat (a real risk for "
            "any large, deep-chested breed) are commonly mentioned, but sources explicitly note "
            "that comprehensive scientific health surveys for this breed are lacking in "
            "published veterinary literature, so these claims are largely extrapolated from "
            "other large mastiff-type breeds rather than studied directly in this one. Reported "
            "lifespan runs roughly 10-14 years."
        ),
    },
    # dog_disease: general (not breed-specific) canine health reference docs, written
    # in original wording from facts verified against Merck/MSD Veterinary Manual,
    # AVMA, AKC, and rabies-in-India literature. Deliberately no drug names/dosages --
    # guidance stays at "consult your vet", matching health_agent.py's house style.
    {
        "id": "doc_disease_parvovirus",
        "title": "Canine Parvovirus",
        "category": "dog_disease",
        "content": (
            "Canine parvovirus (CPV) is a highly contagious viral infection that attacks a dog's "
            "intestinal lining, and it's especially dangerous for puppies and unvaccinated dogs. "
            "It spreads through direct contact with an infected dog or its feces, and indirectly "
            "through contaminated surfaces, food and water bowls, collars, leashes, or even on a "
            "person's hands and clothing after touching an infected dog -- the virus is shed in "
            "feces for up to three weeks after infection and is unusually hardy, surviving on "
            "surfaces and resisting many common disinfectants. Symptoms typically appear about a "
            "week after exposure and include lethargy, loss of appetite, vomiting, and diarrhea "
            "that is often bloody; some infected dogs show few or no symptoms at all. This is a "
            "genuine emergency, not a wait-and-see illness -- parvo can be fatal within days, "
            "especially in puppies, so a dog showing these signs (particularly bloody diarrhea or "
            "vomiting combined with lethargy) needs urgent veterinary care, not home treatment. "
            "Vaccination is the primary defense and is considered critical rather than optional; "
            "it's part of the standard core puppy vaccination series. Until a puppy has completed "
            "its vaccine series, limiting contact with unknown dogs and unfamiliar outdoor areas "
            "(parks, other dogs' homes) reduces exposure risk. If a dog is diagnosed, keeping it "
            "isolated from other dogs and thoroughly disinfecting anything it contacted helps "
            "prevent spreading the infection further, since recovered dogs can continue shedding "
            "the virus for roughly two more weeks after symptoms resolve."
        ),
    },
    {
        "id": "doc_disease_distemper",
        "title": "Canine Distemper",
        "category": "dog_disease",
        "content": (
            "Canine distemper is a contagious viral disease that attacks a dog's respiratory, "
            "digestive, and nervous systems, and it is often fatal, with no cure once a dog is "
            "infected -- treatment can only manage symptoms while the dog's own immune system "
            "fights the virus. It spreads mainly through airborne particles and respiratory "
            "secretions from infected dogs, as well as through contaminated shared bowls or toys; "
            "wildlife outbreaks in an area can also raise the risk for local pet dogs. Early signs "
            "usually include discharge from the eyes and nose, fever, coughing, and difficulty "
            "breathing. If the infection progresses to the nervous system, more serious signs can "
            "follow, including muscle twitching and seizures -- dogs that survive a severe case "
            "are often left with permanent nervous system damage. Puppies under four months old "
            "and any unvaccinated dog are at the highest risk, which is why distemper vaccination "
            "is one of the core shots given early in a puppy's vaccine series (commonly as part "
            "of a combination vaccine) and boosted periodically through adulthood. A dog showing "
            "the early signs above, especially combined with lethargy or a known exposure to a "
            "sick or unvaccinated dog, should be seen by a vet promptly rather than waiting to "
            "see if it resolves on its own, since early veterinary support meaningfully improves "
            "the odds of a good outcome. Dogs diagnosed with distemper need to be kept separated "
            "from other dogs until they've fully recovered, since it remains contagious throughout "
            "the illness."
        ),
    },
    {
        "id": "doc_disease_rabies",
        "title": "Rabies",
        "category": "dog_disease",
        "content": (
            "Rabies is a viral infection that attacks the nervous system and is essentially always "
            "fatal once clinical symptoms appear, in dogs and humans alike -- which is exactly why "
            "prevention through vaccination matters so much more than for almost any other disease "
            "on this list. It spreads through the saliva of an infected animal, almost always via "
            "a bite, though even a scratch or a lick on broken skin can be enough to count as a "
            "real exposure. This is a particularly serious concern in India specifically: India is "
            "estimated to carry the largest share of the world's rabies deaths, with dogs behind "
            "the overwhelming majority of human cases here, which is part of why mass dog "
            "vaccination campaigns are a national public health priority. Symptoms in dogs can "
            "include increased aggression, excessive drooling, difficulty swallowing, and an "
            "apparent fear of water, though some infected dogs instead become unusually quiet, "
            "withdrawn, or develop paralysis rather than aggression -- so the absence of 'classic' "
            "aggressive symptoms doesn't rule it out. If your dog is bitten by, or gets into a "
            "fight with, an unknown or potentially rabid animal, this is an emergency: contact a "
            "vet immediately rather than waiting to see if symptoms develop, since post-exposure "
            "treatment only works before symptoms begin. The same urgency applies to a person "
            "bitten or scratched by any dog whose vaccination status is unknown -- seek medical "
            "care right away rather than waiting. Keeping your own dog's rabies vaccination "
            "current (the standard core vaccine, given from around three to four months of age "
            "and boosted regularly thereafter) is the single most effective thing an owner can do, "
            "both to protect their own dog and to reduce the disease's spread in the wider "
            "community."
        ),
    },
    {
        "id": "doc_disease_kennel_cough",
        "title": "Kennel Cough (Canine Infectious Respiratory Disease Complex)",
        "category": "dog_disease",
        "content": (
            "Kennel cough, more formally called canine infectious respiratory disease complex "
            "(CIRDC), isn't one single illness but a cluster of contagious respiratory infections "
            "-- most often involving the bacterium Bordetella bronchiseptica, canine parainfluenza "
            "virus, or canine adenovirus, sometimes in combination -- that all produce broadly "
            "similar symptoms. The hallmark sign is a sudden, frequent cough, often harsh and "
            "sounding like gagging, retching, or something caught in the throat, sometimes "
            "bringing up white foam; sneezing and a runny nose or eyes are also common, though not "
            "every affected dog coughs. It spreads easily through close contact with an infected "
            "dog, airborne droplets from coughing or sneezing, and contaminated shared items like "
            "toys, bedding, or water bowls -- which is exactly why it's common after boarding, "
            "daycare, grooming, or dog parks, and why it carries the informal name 'kennel cough.' "
            "Most cases are mild and self-resolve within about 7 to 10 days with rest, much like a "
            "human cold, but it's still worth a vet visit to confirm there's nothing more serious "
            "going on, especially in puppies, older dogs, or dogs with existing health problems, "
            "who are at higher risk of the infection worsening into pneumonia. Seek prompt "
            "veterinary care if the cough is accompanied by lethargy, loss of appetite, labored "
            "breathing, or a fever, rather than assuming it will pass on its own. A dog with "
            "kennel cough should be kept away from other dogs until it has fully recovered, since "
            "dogs can shed the infection both before symptoms start and for a couple of weeks "
            "after they resolve."
        ),
    },
    {
        "id": "doc_disease_tick_borne",
        "title": "Tick-Borne Diseases (Ehrlichiosis & Babesiosis)",
        "category": "dog_disease",
        "content": (
            "Ticks don't just irritate a dog's skin -- they can transmit serious blood-borne "
            "infections while feeding, and two of the most significant for dogs are ehrlichiosis "
            "and babesiosis. Ehrlichiosis is caused by Ehrlichia bacteria carried by ticks; "
            "infection can be subclinical (showing no obvious signs), acute, or occasionally "
            "chronic, and bloodwork commonly shows a drop in platelets along with mild anemia. "
            "Babesiosis is caused by Babesia, a tick-borne parasite that infects red blood cells "
            "directly; its severity varies a lot between dogs, with typical signs including fever "
            "alongside progressive anemia, dark or discolored urine, and jaundice (a yellowish "
            "tint to the gums or eyes) as red blood cells break down -- severe cases can be "
            "life-threatening and may need a blood transfusion. Because both diseases share "
            "overlapping, fairly nonspecific symptoms (lethargy, fever, pale gums, reduced "
            "appetite) with several other illnesses, a vet typically needs bloodwork to tell them "
            "apart and confirm a diagnosis rather than relying on symptoms alone. If your dog "
            "seems unusually tired, feverish, or has pale or yellowish gums -- especially after a "
            "known tick bite or exposure to a tick-heavy area -- it's worth a prompt vet visit "
            "rather than waiting, since earlier treatment generally means a better outcome. "
            "Prevention centers on tick control: regular tick checks after being outdoors "
            "(especially in grassy or wooded areas), prompt removal of any tick found, and a "
            "vet-recommended tick-prevention product used consistently, since a single missed "
            "tick season is often how these infections get started."
        ),
    },
    {
        "id": "doc_disease_intestinal_worms",
        "title": "Intestinal Worms & Deworming",
        "category": "dog_disease",
        "content": (
            "Intestinal worms are extremely common in dogs, especially puppies -- roundworms and "
            "hookworms are the two most frequent, and tapeworms are also common, usually picked up "
            "from swallowing an infected flea while grooming. Roundworms are so widespread in "
            "puppies that a large share are estimated to be born already carrying them, passed "
            "from the mother before or shortly after birth. Signs of a worm infection can include "
            "a visibly swollen or 'pot-bellied' abdomen (especially in puppies), diarrhea, "
            "vomiting, weight loss despite normal appetite, a dull coat, or visible worms or worm "
            "segments in the stool -- though many infected dogs show no obvious symptoms at all, "
            "which is exactly why routine deworming and fecal testing matter rather than waiting "
            "for visible signs. Puppies are typically dewormed on a repeating schedule starting at "
            "a few weeks of age and continuing every few weeks through their first several months, "
            "since a single dose generally clears adult worms but not eggs or migrating larvae, "
            "so a repeat dose a few weeks later is standard. Adult dogs are usually kept on routine "
            "deworming or monthly broad-spectrum parasite prevention, with dogs that scavenge, eat "
            "raw food, hunt, or live in a household with young children often needing more frequent "
            "protection. Roundworms and hookworms can also spread to people in rare cases, which is "
            "part of why consistent deworming matters for household health, not just the dog's "
            "own. Your vet can recommend the right deworming schedule and products for your dog's "
            "specific age, lifestyle, and risk level."
        ),
    },
    {
        "id": "doc_disease_core_vaccination_schedule",
        "title": "Core Vaccination Schedule",
        "category": "dog_disease",
        "content": (
            "Vaccines are grouped into 'core' (recommended for essentially every dog, because the "
            "diseases they prevent are serious, widespread, or legally required) and 'non-core' "
            "(recommended only for dogs with specific risk factors, like boarding frequently or "
            "living in a tick-heavy area). The core vaccines for dogs are the combination shot "
            "commonly called DHPP or DA2PP, which protects against distemper, parvovirus, "
            "adenovirus/hepatitis, and parainfluenza together, plus rabies as a separate vaccine. "
            "Puppies typically receive their first DHPP-type dose around 6-8 weeks old, with "
            "follow-up doses roughly every 2-4 weeks until about 14-16 weeks of age -- multiple "
            "doses are needed because a puppy's immune response to any single dose isn't reliable "
            "while maternal antibodies are still fading. Rabies vaccination is usually given once "
            "the puppy reaches around 3-4 months old. After the puppy series, dogs get a booster "
            "roughly a year later, and then on an ongoing schedule your vet sets based on vaccine "
            "type and local requirements -- commonly every one to three years, since guidance and "
            "local/legal rules both vary by vaccine and region. Keeping to the recommended "
            "schedule matters most during puppyhood, when a dog's immune system is least able to "
            "fight off serious infections like parvovirus and distemper on its own, but staying "
            "current as an adult still meaningfully reduces disease risk. Because exact timing "
            "varies by puppy, vaccine brand, and local disease risk, your vet is the right person "
            "to confirm the specific schedule for your dog rather than following a generic chart "
            "exactly."
        ),
    },
    # cat breed_guide + cat_disease: same sourcing/wording standard as the dog content
    # above, from PetMD, Catster, Cornell Feline Health Center, AAHA/AAFP vaccination
    # guidelines, VCA Hospitals, Wisdom Panel, and Wikipedia.
    {
        "id": "doc_breed_persian_cat",
        "title": "Persian Cat Breed Guide",
        "category": "breed_guide",
        "content": (
            "Persian cats are medium-to-large, calm, affectionate cats best known for their "
            "long, luxurious coat and flat, rounded face. They are gentle, quiet companions "
            "that prefer a settled routine over an active one, and their exercise needs are "
            "modest -- some supervised play to keep weight in check is enough, since their "
            "flat-faced build makes strenuous activity harder for them than for most cats. "
            "Coat care is the defining demand of this breed: their dense, long fur mats easily "
            "and needs daily brushing, plus regular bathing and face cleaning, since tear "
            "staining and debris collect easily around their shortened muzzle. Health-wise, "
            "Persians carry a genuinely elevated risk of polycystic kidney disease (PKD), an "
            "inherited condition that can eventually lead to kidney failure -- estimates of how "
            "many Persians carry it vary by source and country, but it's common enough that "
            "genetic testing of breeding cats is widely recommended, and there is no cure once "
            "a cat develops it. Their brachycephalic (flat-faced) anatomy also means breathing "
            "difficulty, a tendency to overheat, and an elongated soft palate that can "
            "partially block the airway; dental crowding and progressive retinal atrophy "
            "(a cause of eventual blindness) are also reported, along with a somewhat higher "
            "rate of hip dysplasia than many other breeds. Because of the kidney and breathing "
            "risks specifically, routine veterinary checkups matter more for this breed than "
            "for an average cat. Persians are generally long-lived despite this list, typically "
            "reaching into their early-to-mid teens."
        ),
    },
    {
        "id": "doc_breed_siamese_cat",
        "title": "Siamese Cat Breed Guide",
        "category": "breed_guide",
        "content": (
            "Siamese cats are medium-sized, strikingly vocal, highly social cats that form "
            "close bonds with their owners -- often described as behaving more like a dog than "
            "a typical cat in how closely they follow their person around. They are intelligent "
            "and easily bored, so they need real mental stimulation: interactive toys, puzzle "
            "feeders, and active play sessions matter more for this breed than just physical "
            "exercise alone. Their short, fine coat needs very little grooming -- an occasional "
            "brush is enough. The breed's best-documented health concern is amyloidosis, a "
            "genetic condition where an abnormal protein builds up in organs (most often the "
            "liver), which can eventually lead to organ failure; it cannot be prevented, but "
            "regular wellness exams and bloodwork can help catch it earlier. Dental disease is "
            "also common in Siamese cats, making regular tooth brushing and dental checkups "
            "worthwhile. Respiratory issues, including asthma, are reported more often in this "
            "breed than average, and progressive retinal atrophy and certain lymphomas also "
            "appear on breed health lists. Because Siamese cats are so people-oriented, they "
            "don't do well left alone for long stretches and can become anxious or destructive "
            "without enough attention and stimulation. With generally good health otherwise, "
            "Siamese cats tend to be a long-lived breed, commonly reaching well into their "
            "teens."
        ),
    },
    {
        "id": "doc_breed_maine_coon_cat",
        "title": "Maine Coon Cat Breed Guide",
        "category": "breed_guide",
        "content": (
            "Maine Coons are the largest common domestic cat breed, with adults typically "
            "weighing around 5.5-10 kg (12-22 lb), and are known for an easygoing, friendly "
            "temperament that gets along well with children and other pets. Despite their calm "
            "nature, they're an active breed that benefits from daily play and some form of "
            "exercise to stay in shape given their size. Their thick, shaggy double coat sheds "
            "noticeably and needs regular brushing, several times a week, to prevent matting, "
            "especially around the belly and hindquarters. The breed's single most important "
            "health concern is hypertrophic cardiomyopathy (HCM), a thickening of the heart "
            "muscle and the most common heart disease in cats generally -- Maine Coons carry a "
            "specific genetic mutation linked to it, and while a genetic test exists for this "
            "breed (unusual among cat breeds), a negative result doesn't guarantee a cat will "
            "never develop HCM, so periodic cardiac screening still matters. Hip dysplasia is "
            "also reported more often in Maine Coons than in most cat breeds, which can lead to "
            "arthritis and discomfort, usually managed with weight control and a joint-friendly "
            "diet, with surgery reserved for severe cases. Given their large frame, keeping a "
            "Maine Coon at a healthy weight meaningfully reduces joint strain over its life. "
            "Reported lifespans generally fall around 10-13 years."
        ),
    },
    {
        "id": "doc_breed_british_shorthair_cat",
        "title": "British Shorthair Cat Breed Guide",
        "category": "breed_guide",
        "content": (
            "British Shorthairs are sturdy, round-faced, calm cats with a famously easygoing, "
            "reserved temperament -- affectionate on their own terms, but not usually a "
            "constantly-meowing or lap-demanding breed, though most will settle for a cuddle "
            "when they choose to. Their exercise needs are moderate; regular play is still "
            "important since their stocky build makes them prone to weight gain, especially "
            "after neutering and in middle age (commonly flagged starting around 7 years old). "
            "Coat care is light -- their dense, plush coat needs only weekly brushing for most "
            "of the year. Overall, this is considered one of the healthier purebred cat breeds, "
            "with a reported lifespan of roughly 12-20 years and relatively few widespread "
            "genetic conditions. The main breed-specific concern is hypertrophic cardiomyopathy "
            "(HCM), a thickening of the heart muscle that has no cure, though medication can "
            "reduce complications -- buying from a breeder who screens for it is the standard "
            "recommendation. Polycystic kidney disease is also reported in the breed, though "
            "less consistently than in Persians. Dental disease and obesity are the two most "
            "common everyday health issues owners should watch for, both of which are "
            "preventable with regular dental care, portion control, and exercise rather than "
            "being an inherited risk unique to this breed."
        ),
    },
    {
        "id": "doc_breed_bengal_cat",
        "title": "Bengal Cat Breed Guide",
        "category": "breed_guide",
        "content": (
            "Bengal cats are medium-to-large, energetic, highly intelligent cats bred for a "
            "wild, leopard-like spotted coat, and they are considerably more active than most "
            "domestic breeds -- they need substantial daily play, climbing opportunities, and "
            "mental stimulation, and tend toward destructive behavior if bored or under-"
            "exercised. Many Bengals also have a strong hunting instinct and dislike being "
            "picked up or restrained, which is worth knowing in households with small children. "
            "Their short coat needs minimal grooming, just occasional brushing. Health-wise, "
            "hypertrophic cardiomyopathy (HCM) -- a thickening of the heart muscle -- is "
            "considered a major concern in the breed, documented in a meaningful share of "
            "Bengals, which is why annual veterinary screening of breeding cats is recommended; "
            "genetic testing exists but can't catch every form of the disease, so regular "
            "wellness visits still matter even for tested cats. Progressive retinal atrophy "
            "(PRA-b), an inherited condition that gradually causes blindness with no cure or "
            "treatment, and pyruvate kinase deficiency, a genetic cause of anemia, are both "
            "specifically linked to this breed and worth asking a breeder about. Hip dysplasia "
            "is also reported. Despite this list, Bengals are generally considered a "
            "reasonably healthy breed when bred from screened parents, with a typical lifespan "
            "of around 12-16 years."
        ),
    },
    {
        "id": "doc_breed_indian_domestic_shorthair_cat",
        "title": "Indian Domestic Shorthair Cat Guide",
        "category": "breed_guide",
        "content": (
            "The Indian Domestic Shorthair -- often just called a desi cat, 'Billi,' or street "
            "cat -- is not a formally recognized breed with a fixed standard the way a Persian "
            "or Siamese is; it's a landrace population of mixed ancestry that has lived "
            "alongside people across the Indian subcontinent for a very long time, and this is "
            "genuinely the most common type of cat in Indian households, not a specialty breed. "
            "Because it isn't standardized, appearance varies a fair amount, though it's "
            "typically a medium-sized, muscular cat weighing roughly 3-5 kg, with a short, "
            "low-shedding single coat that needs only occasional brushing and copes well with "
            "India's heat and humidity. Temperamentally, these cats are generally described as "
            "intelligent, resilient, and affectionate once they bond with their household, "
            "though a cat with any amount of outdoor/street life in its background may take "
            "longer to warm up to people than a cat raised entirely indoors from kittenhood. "
            "There's no reliable breed-specific health data for this population the way there "
            "is for pedigreed breeds -- claims that desi cats are unusually hardy or disease-"
            "free are common in casual sources but aren't backed by rigorous studies, so it's "
            "safest to assume a desi cat needs the same baseline care as any cat: core "
            "vaccinations, regular deworming/parasite control, and routine checkups, with no "
            "special breed-specific risk to plan around. Mixed-ancestry cats like this one do "
            "tend to avoid the single-gene inherited conditions concentrated in some pedigreed "
            "breeds (like Persian PKD or Maine Coon HCM), simply because of their more diverse "
            "gene pool, though this is a general tendency rather than a guarantee against all "
            "disease."
        ),
    },
    {
        "id": "doc_disease_feline_panleukopenia",
        "title": "Feline Panleukopenia (Feline Distemper)",
        "category": "cat_disease",
        "content": (
            "Feline panleukopenia (also called feline distemper or feline parvo, since it's "
            "caused by a close relative of canine parvovirus) is a highly contagious, often "
            "fatal viral disease most dangerous to kittens. Symptoms typically include lethargy, "
            "loss of appetite, high fever, vomiting, and severe diarrhea; because the virus "
            "also destroys white blood cells, it leaves a cat with almost no infection-fighting "
            "ability while it's sick. Kittens infected before birth can develop a lifelong "
            "'wobbly,' uncoordinated gait from damage to the cerebellum. The virus is unusually "
            "hardy: it can survive for months indoors and even survive freezing outdoors, "
            "spreading through an infected cat's feces, vomit, urine, and nasal secretions, as "
            "well as on shared litter boxes, bowls, toys, and even on a person's hands or "
            "clothing after contact with an infected cat or its environment. There is no "
            "specific antiviral cure -- treatment is purely supportive (IV fluids, nutritional "
            "support, anti-nausea medication from a vet), and starting that support early makes "
            "a real difference to survival. Vaccination is highly effective and is the main "
            "defense: kittens typically start a vaccine series around 6-8 weeks old, with "
            "boosters roughly every 3-4 weeks until 16-20 weeks, since a kitten's natural "
            "maternal antibodies can otherwise block the vaccine from working too early. Any "
            "kitten or cat showing sudden severe lethargy, vomiting, and diarrhea together "
            "needs urgent veterinary attention, not a wait-and-see approach."
        ),
    },
    {
        "id": "doc_disease_feline_leukemia_virus",
        "title": "Feline Leukemia Virus (FeLV)",
        "category": "cat_disease",
        "content": (
            "Feline leukemia virus (FeLV) spreads mainly through close, prolonged contact with "
            "an infected cat -- shared saliva and urine are the most common routes, through "
            "mutual grooming, shared food bowls and litter boxes, or bite wounds, and a mother "
            "cat can also pass it to kittens before birth or through nursing. The virus doesn't "
            "survive long outside a cat's body, so it isn't something owners need to worry "
            "about picking up from the environment the way panleukopenia is. After exposure, "
            "some cats manage to clear the infection on their own, but many -- especially "
            "kittens, who are far more vulnerable than adult cats -- go on to a progressive "
            "infection that weakens the immune system over time and raises the risk of certain "
            "cancers and anemia; this form is usually fatal eventually, though an infected cat "
            "can sometimes look and act healthy for years before symptoms appear. No single "
            "test at one point in time can fully confirm a progressive infection, so a vet may "
            "recommend retesting. There is no cure, so management focuses on keeping an "
            "infected cat strictly indoors, away from other cats, with veterinary checkups at "
            "least every six months. Vaccination is considered a core vaccine for kittens under "
            "a year old and reduces risk, though it isn't a guarantee of protection -- the "
            "surest protection is simply preventing exposure to infected cats in the first "
            "place, which matters most for any cat allowed outdoors or living with an "
            "unvaccinated or untested cat."
        ),
    },
    {
        "id": "doc_disease_feline_immunodeficiency_virus",
        "title": "Feline Immunodeficiency Virus (FIV)",
        "category": "cat_disease",
        "content": (
            "Feline immunodeficiency virus (FIV) is a lifelong viral infection spread mainly "
            "through deep bite wounds from an infected cat, which makes outdoor, unneutered "
            "male cats that fight with other cats the group at highest risk; casual, friendly "
            "contact like shared food bowls or grooming is not considered an efficient way for "
            "the virus to spread, and sexual contact is not a significant route either. A "
            "pregnant cat infected with FIV can pass some risk to her kittens. Many FIV-positive "
            "cats show no symptoms for years -- the infection can sit quietly for a long time "
            "before any illness appears, and when it does, it often comes in cycles of sickness "
            "followed by periods of apparent good health, rather than one steady decline. "
            "Later-stage complications can include recurring infections of the eyes, skin, "
            "urinary tract, and respiratory tract, along with dental problems. Importantly, "
            "FIV-positive cats that aren't also infected with feline leukemia virus commonly "
            "live a normal lifespan with appropriate care -- an FIV diagnosis is not the same "
            "kind of near-certain death sentence that FeLV can be. There's no cure, so the focus "
            "is on management: keeping the cat indoors (both to protect it and to prevent "
            "spreading the virus to other cats), veterinary checkups at least every six months, "
            "prompt treatment of any infection, and good nutrition and dental care to support "
            "the immune system."
        ),
    },
    {
        "id": "doc_disease_feline_upper_respiratory_infection",
        "title": "Feline Upper Respiratory Infection (Cat Flu)",
        "category": "cat_disease",
        "content": (
            "Feline upper respiratory infection, often called 'cat flu,' is mostly viral --"
            " feline herpesvirus (also called feline viral rhinotracheitis) and feline "
            "calicivirus together cause roughly 90% of cases, with bacteria like chlamydia or "
            "mycoplasma usually showing up as secondary infections after a virus has already "
            "done the initial damage. Typical signs include sneezing, coughing, watery or "
            "colored discharge from the eyes and nose, conjunctivitis (red, swollen eye "
            "membranes), mouth ulcers, and reduced appetite from a blocked sense of smell. "
            "Most uncomplicated cases in otherwise healthy adult cats can be managed at home "
            "with supportive care and often clear up within one to two weeks on their own, "
            "though a vet may prescribe antiviral treatment for eye involvement or antibiotics "
            "if a secondary bacterial infection sets in. Kittens, senior cats, and cats with a "
            "weakened immune system should be seen by a vet at the very first sign of illness "
            "rather than waiting, since they're more likely to develop complications. Watch for "
            "extreme lethargy, pale gums, or difficulty breathing -- these warrant urgent "
            "veterinary care, not home management. A notable fact for cat owners: cats infected "
            "with feline herpesvirus typically carry it for life and can have flare-ups during "
            "stress, even after recovering from the first infection. Vaccination doesn't "
            "prevent every infection but meaningfully reduces how severe an episode is and how "
            "much virus an infected cat sheds to others."
        ),
    },
    {
        "id": "doc_disease_feline_lower_urinary_tract_disease",
        "title": "Feline Lower Urinary Tract Disease (FLUTD)",
        "category": "cat_disease",
        "content": (
            "Feline lower urinary tract disease (FLUTD) is an umbrella term for several "
            "conditions affecting a cat's bladder and urethra -- including bladder "
            "inflammation, crystals, stones, and urethral blockages -- and it is one of the "
            "most important things a cat owner can learn to recognize early. Warning signs "
            "include straining to urinate, passing only small amounts, frequent trips to the "
            "litter box without much result, crying out while urinating, blood in the urine, "
            "and excessive licking around the genital area. This becomes a true, immediate "
            "emergency specifically in male cats: because the male urethra is narrower and "
            "longer than a female's, it's far more prone to becoming completely blocked by "
            "crystals, mucus, or small stones. A fully blocked cat cannot pass any urine at "
            "all, and toxins build up in the bloodstream quickly -- sources vary on the exact "
            "window, but a blocked cat can become critically ill or die within roughly one to a "
            "few days without treatment, so if you are at all unsure whether your male cat can "
            "urinate, treat it as an emergency and call a vet immediately rather than waiting "
            "until morning. Signs of a full blockage include a swollen, painful abdomen, "
            "repeated unproductive straining, vomiting, and eventual collapse. Treatment for a "
            "blockage requires a vet to relieve it directly, usually with sedation and a "
            "urinary catheter, sometimes followed by further care for stones or chronic "
            "management. Milder, non-blocked FLUTD episodes are also worth a prompt vet visit, "
            "since stress, dehydration, and diet all play a role and recurrence is common "
            "without addressing the underlying cause."
        ),
    },
    {
        "id": "doc_disease_cat_vaccination_schedule",
        "title": "Core Vaccination Schedule for Cats",
        "category": "cat_disease",
        "content": (
            "Veterinary vaccination guidelines (from the AAHA/AAFP feline vaccination task "
            "force) classify a small set of vaccines as 'core' -- recommended for essentially "
            "every cat regardless of lifestyle, because the diseases they prevent are severe, "
            "widespread, or legally required. These core vaccines cover feline herpesvirus "
            "(FHV-1), feline calicivirus (FCV), feline panleukopenia (FPV) -- usually given "
            "together as a single combination vaccine often called FVRCP -- plus rabies, and "
            "feline leukemia virus (FeLV) for kittens under one year old. A typical kitten "
            "schedule starts the FVRCP combination at 6-8 weeks old, with further doses roughly "
            "every 3-4 weeks until the kitten reaches 16-20 weeks, since antibodies passed on "
            "from the mother can otherwise block the vaccine from working if given too early; "
            "current guidelines also recommend one more FVRCP booster at 6 months to close any "
            "remaining gap. FeLV vaccination for kittens typically starts around 8 weeks, with "
            "two doses spaced 3-4 weeks apart. After the kitten series, FVRCP and rabies are "
            "generally re-boosted every 1-3 years depending on the specific vaccine and local "
            "law, while ongoing FeLV vaccination is usually considered optional ('non-core') "
            "for adult cats with a low risk of exposure, such as indoor-only cats with no "
            "contact with unknown cats. Pregnant cats and kittens younger than 4 weeks should "
            "not be vaccinated. Because local disease risk, lifestyle (indoor vs. outdoor), and "
            "legal requirements all affect the right schedule, a vet should set the exact plan "
            "for an individual cat rather than following a generic timeline alone."
        ),
    },
]
