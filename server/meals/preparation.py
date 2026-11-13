"""Match catalogue preparation states without inventing cooking corrections."""

PREPARATION_CODES = {
    "raw": ("raw", "RAW"),
    "boiled": ("boiled", "BOIL", "BOILDR"),
    "steamed": ("steamed", "STEAM"),
    "fried": ("fried", "FRIE"),
    "baked": ("baked", "BAK"),
    "grilled": ("grilled", "GRIL"),
    "other": (
        "other",
        "IND",
        "MASH",
        "MIX",
        "CANN",
        "DRIE",
        "FROZ",
        "ROAS",
        "SALT",
        "SEMI",
        "SMOK",
        "SOUR",
    ),
    "unknown": ("unknown", "X"),
}
