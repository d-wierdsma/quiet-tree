# QuietTree

An interactive silence-powered classroom & room noise meter inspired by BouncyBalls.org: keep quiet and watch a living tree sprout, branch out, and bloom; get too loud and the wind shakes leaves loose until the tree withers and restarts from a new seed once calm returns.

## Features
- **Live Microphone Sensing** (Web Audio API with voice-band emphasis and sensitivity control)
- **Gradual Withering & Regrowth**: loud rooms shake leaves loose and drain tree vitality; sustained noise withers the tree, and silence automatically plants and sprouts a fresh seed
- **5 Visual Themes**: `Oak`, `Sakura`, `Autumn`, `Willow`, and `Enchanted`
- **BouncyBalls-style Settings Sidebar**: Microphone toggle, Sensitivity slider, Total (canopy fullness) slider, Theme selector, and Noise Alert toggle (`No sound`, `Beep`, `Shush` — synthesized offline via Web Audio API)
- **Instant Testing**: Hold **Space** or the **Hold to Test Noise** button to test withering even without a microphone

## Local Development

```bash
npm install
npm run dev
```

## Production Build & Server

```bash
npm run build
npm start
# Open http://localhost:3000
```
