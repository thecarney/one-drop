# One Drop

A painterly 3D web game. You are one drop of water, from an ocean storm to wherever the water goes.

It is a work in progress. It runs best on a newer tablet, laptop or desktop.

## Run it locally

There is no build step. Serve this folder with any static web server, such as `python3 -m http.server`, and open the address it prints.

## Layout

- `index.html` and `src/`: the game, in plain JavaScript modules
- `vendor/`: [three.js](https://threejs.org), under the MIT License
- `test/`: scripts that play the game in a headless browser. They need `playwright-core`, and the path to Chromium is set in `test/shot.js`.

Mountain shapes come from USGS elevation data, via AWS Terrain Tiles.
