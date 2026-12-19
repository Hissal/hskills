# Retries run from our own database

Failed deliveries are retried from the `deliveries` table in our own database, not from a message
broker. We run one small server, and nobody here wants to operate a broker for a few hundred
deliveries a day. A delivery gets 5 attempts over about an hour and is then dead: most endpoints
that fail are back within minutes, and the customer can resend the rest from the dashboard.
