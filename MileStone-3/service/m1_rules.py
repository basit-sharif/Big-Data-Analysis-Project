"""Milestone 1 rules, copied word for word from the Milestone 1 notebooks by a script.

Do not edit by hand: change the notebooks instead.
"""
import re

# From Step-2_Clean_data.ipynb, cell 6
ROMAN_URDU_WORDS = {
    "hai", "hain", "hy", "nahi", "nhi", "bhai", "bhi", "kya", "kia", "yeh", "ye",
    "acha", "achi", "acchi", "bohat", "bahut", "bht", "mein", "se", "ko", "ka",
    "ki", "ke", "aur", "gari", "gaari", "gadi", "wala", "wali", "sahi", "kar",
    "karo", "tha", "thi", "aap", "ap", "apna", "koi", "kab", "kitni", "kitna",
    "kitne", "lakh", "lakhs", "hoga", "hogi", "chahiye", "zabardast", "mehngi",
    "sasti", "pakistan", "yar", "yaar", "jee", "ji", "kuch", "sab", "wo", "woh",
}

# From Step-2_Clean_data.ipynb, cell 6
def detect_language(text):
    if re.search(r"[\u0600-\u06FF]", text):
        return "Urdu"
    words = re.findall(r"[a-z]+", text.lower())
    if any(w in ROMAN_URDU_WORDS for w in words):
        return "Roman Urdu"
    return "English"

# From Step-4_Recommendation_engine.ipynb, cell 6
def video_format(title):
    t = title.lower()
    if re.search(r"quick review|goes live|go live|going live|will be live|live soon|live today|live tonight|stay tuned|visit now", t):
        return "Short / teaser"
    if re.search(r"owner|user review", t):
        return "Owner review"
    if re.search(r"first look", t):
        return "First look"
    if re.search(r"expert review", t):
        return "Expert review"
    if re.search(r"drive", t):
        return "Test drive"
    return "Other"

# From Step-4_Recommendation_engine.ipynb, cell 6
CELEBRITIES = ["ducky", "tabish", "zainab", "mustafa", "mishkat", "aadi khan"]

# From Step-4_Recommendation_engine.ipynb, cell 14
CAR_NAMES = {
    "MG HS Super Hybrid": r"\bhs ?(?:super ?)?hybrid|\bmg ?hs\b(?! ?phev)", "MG HS PHEV": r"\bhs ?phev",
    "MG ZS Hybrid+": r"\bmg ?zs\b", "MG U9": r"\bu9\b", "MG Binguo": r"binguo", "MG Cyberster": r"cyberster",
    "Jaecoo J5": r"\bj5\b", "Jaecoo J7": r"\bj7\b", "Omoda 7": r"\bomoda\b",
    "Chery Tiggo 4": r"tiggo ?4", "Chery Tiggo 7": r"tiggo ?7", "Chery Tiggo 8": r"tiggo ?8", "Chery Tiggo 9": r"tiggo ?9",
    "Chery QQ3": r"\bqq ?3\b", "Lepas": r"\blepas\b",
    "Deepal S05": r"\bdeepal\b|\bs ?05\b", "Deepal S07": r"\bs ?07\b",
    "Haval H6": r"\bh ?6\b", "Haval H7": r"\bh ?7\b", "Haval Jolion": r"jolion",
    "Tank 300": r"tank ?300", "Tank 500": r"tank ?500", "GWM Cannon": r"cannon|\bp ?[35]00\b", "GWM ORA": r"\bora ?\d?\b",
    "BYD Atto 2": r"atto ?2", "BYD Atto 3": r"atto ?3", "BYD Seal": r"\bseal\b", "BYD Sealion": r"sealion", "BYD Shark": r"\bshark\b",
    "Changan Oshan X7": r"oshan", "Changan Alsvin": r"alsvin", "Avatr": r"avatr", "Changan Nevo": r"\bnevo\b",
    "Jetour": r"jetour", "Kaiyi": r"kaiyi|e-? ?qute", "Nora EV": r"\bnora\b", "Honri VE": r"honri",
    "XPeng": r"xpeng|\bl ?03\b", "Arcfox": r"arcfox", "iCAUR": r"icaur|\bv ?2[37]\b", "GAC Aion": r"\baion\b",
    "Toyota Corolla": r"corolla(?! ?cross)", "Toyota Corolla Cross": r"corolla ?cross", "Toyota Yaris": r"yaris",
    "Toyota Fortuner": r"fortuner", "Toyota Land Cruiser": r"land ?cruiser|\blc ?(?:70|80|200|300)\b", "Toyota Hilux": r"hilux|\brevo\b",
    "Toyota Prado": r"prado", "Toyota C-HR": r"\bc-? ?hr\b", "Toyota Camry": r"camry",
    "Honda Civic": r"civic", "Honda City": r"honda city", "Honda HR-V": r"\bhr-? ?v\b", "Honda BR-V": r"\bbr-? ?v\b",
    "Honda CR-V": r"\bcr-? ?v\b", "Honda Vezel": r"vezel",
    "Suzuki Alto": r"\balto\b", "Suzuki Cultus": r"cultus", "Suzuki Swift": r"swift", "Suzuki Wagon R": r"wagon ?r\b",
    "Suzuki Jimny": r"jimny", "Suzuki Fronx": r"fronx",
    "Kia Sportage": r"sportage", "Kia Stonic": r"stonic", "Kia Sorento": r"sorento", "Kia Picanto": r"picanto",
    "Hyundai Tucson": r"tucson", "Hyundai Elantra": r"elan?tra|elentra", "Hyundai Sonata": r"sonata",
    "Hyundai Santa Fe": r"santa ?fe", "Hyundai Palisade": r"palisade",
    "Isuzu D-Max": r"d-? ?max", "Peugeot 2008": r"peugeot", "Proton": r"proton|\bsaga\b", "Nissan Serena": r"serena",
}

# From Step-4_Recommendation_engine.ipynb, cell 14
ASKED_FORMATS = {
    "Expert review": r"expert",
    "Owner review": r"owner|user",
    "First look": r"first look",
    "Comparison": r"compar|\bvs\b",
    "Test drive": r"drive",
}

# From Step-4_Recommendation_engine.ipynb, cell 14
REQUEST_WORDS = r"\b(?:please|plz|pls|plzz|kindly|request|we want|we need|bring|make|karo|kro|kren|krein|krain|karain|karein|kijiye|banao|bnao|banayen|bnayen|bnaya|banaya|kab aye|kab ayega|do a|do an|do the)\b"

# From Step-4_Recommendation_engine.ipynb, cell 14
VIDEO_WORDS = r"\b(?:review|reviews|video|comparison|compare|vs)\b"

# From Step-4_Recommendation_engine.ipynb, cell 16
TOPICS = {
    "Price & value": (
        r"price|qeemat|keemat|qimat|mehng|mehang|costly|expensive|over ?priced|value for money|worth|lakh|\blacs?\b|crore|\bcr\b|million|\btax",
        "state the on-road price with taxes and compare it with rivals at the same price",
    ),
    "Fuel average & range": (
        r"average|\bavg\b|mileage|km/l|kmpl|\brange\b|fuel|petrol|battery|charging|charger",
        "test the real fuel average or EV range on the road, not the brochure figure",
    ),
    "Features & interior": (
        r"feature|sunroof|screen|adas|\bseats?\b|interior|infotainment|carplay|airbag",
        "go through the features, including what is missing compared with other markets",
    ),
    "Looks & design": (
        r"\blooks?\b|design|ugly|beautiful|stylish|\bshape\b|colou?r|khoobsurat|khubsurat",
        "show the car clearly from every angle, in a popular colour",
    ),
    "After-sales, parts & resale": (
        r"after ?sales?|\bparts\b|spare|service|resale|depreciation|dealer|warranty|maintenance|reliab",
        "cover after-sales service, parts availability and resale value",
    ),
    "Presenter & video": (
        r"suneel|sunil|manj|munj|presenter|\bhost\b|anchor|camera ?man|\bvoice\b|audio|editing|music|urdu|english|thumbnail",
        "keep a real host's voice (no AI voice-over), speak in Urdu and keep it focused",
    ),
    "Trust (paid or biased)": (
        r"\bpaid\b|sponsor|commission|biased|khilaya|khilaye|pes[ae] diye|paise diye|advertis|promot",
        "say clearly whether the video is sponsored, and show the cons as well as the pros",
    ),
}

# From Step-4_Recommendation_engine.ipynb, cell 4
MIN_AGE_DAYS = 7

# From Step-4_Recommendation_engine.ipynb, cell 4
MIN_REQUESTS = 2
