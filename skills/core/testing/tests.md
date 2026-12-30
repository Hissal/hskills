# Good and bad tests

A good test checks one behaviour users or callers care about, through the public API, and is named for WHAT happens, not HOW.

## Verify through the interface

```typescript
// BAD: goes around the interface to check
test("createUser saves to database", async () => {
  await createUser({ name: "Alice" });
  const row = await db.query("SELECT * FROM users WHERE name = ?", ["Alice"]);
  expect(row).toBeDefined();
});

// GOOD
test("createUser makes user retrievable", async () => {
  const user = await createUser({ name: "Alice" });
  const retrieved = await getUser(user.id);
  expect(retrieved.name).toBe("Alice");
});
```

## Tautological

```typescript
// BAD: the expected value is computed the way the code computes it
test("calculateTotal sums line items", () => {
  const items = [{ price: 10 }, { price: 5 }];
  const expected = items.reduce((sum, i) => sum + i.price, 0);
  expect(calculateTotal(items)).toBe(expected);
});

// GOOD: worked out by hand from the test's own inputs
test("calculateTotal sums line items", () => {
  expect(calculateTotal([{ price: 10 }, { price: 5 }])).toBe(15);
});
```

## Shipped values

The spec says the player moves at 5 m/s and mud halves the speed.

```typescript
// BAD: both break when a designer retunes the player
test("player moves at 5 m/s", () => {
  expect(player.speed).toBe(5);
});
test("player covers 10 m in 2 s", () => {
  expect(move(player, { seconds: 2 }).distance).toBe(10);
});

// GOOD: the test brings its own speed
test("distance is speed times time", () => {
  expect(move({ speed: 3 }, { seconds: 2 }).distance).toBe(6);
});

// GOOD: a relation that holds for any sensible value
test("mud slows the player", () => {
  expect(inMud(player).speed).toBeLessThan(player.speed);
});
```
