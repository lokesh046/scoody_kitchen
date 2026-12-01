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
]
