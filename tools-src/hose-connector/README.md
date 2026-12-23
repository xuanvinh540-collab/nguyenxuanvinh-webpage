# Hose connector

A threaded connector that joins a **garden hose** to a tap adapter.
Change the sizes in the browser, then print two parts: the *body* and the *cap*.

## How it fits together

1. Push the hose over the barb on the body.
2. Slide the cap down over the hose.
3. Hold the collar and turn the cap until it clamps.

## Sizes you can change

| Part   | Setting        | Default | Range      |
| ------ | -------------- | ------- | ---------- |
| Input  | Plug diameter  | 21 mm   | 12 to 60   |
| Output | Hose diameter  | 16 mm   | 8 to 60    |
| Collar | Length         | 15 mm   | 6 to 50    |
| Cap    | Length         | 34 mm   | 28 to 70   |

## Before you print

- Print the short **fit test** first. It uses the real diameter.
- Too tight? Raise the clearance by `0.1` mm and test again.
- Both ends start with `0.2` mm of clearance.
- Thread clearance is `0.8` mm on the diameter.

## Build

```bash
npm install
npm run build
```

The geometry lives in `model.js`. The page around it is in `app.js`.
