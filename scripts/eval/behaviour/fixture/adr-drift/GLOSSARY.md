# hookpost

Sends events from our product to the endpoints customers give us.

## Language

**Delivery**:
One event on its way to one endpoint, with every attempt made to send it.
_Avoid_: Message, job

**Endpoint**:
A customer's URL that receives deliveries.
_Avoid_: Target, hook

**Dead**:
A delivery we have stopped trying to send.
_Avoid_: Failed, expired
