from __future__ import annotations

TOPIC_RULES = {
    'Identity & fraud': ('identity', 'fraud', 'not mine', 'unauthorized'),
    'Credit reporting accuracy': ('credit report', 'incorrect information', 'score'),
    'Payments & fees': ('payment', 'fee', 'interest', 'charge'),
    'Debt collection': ('collection', 'collector', 'debt'),
    'Account access': ('close', 'cancel', 'access', 'blocked'),
}


def classify_topic(text: str | None) -> str:
    normalized = (text or '').casefold()
    for topic, terms in TOPIC_RULES.items():
        if any(term in normalized for term in terms):
            return topic
    return 'Other service issues'
