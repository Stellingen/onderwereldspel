'use strict';
// M4-02: korte versie (500 rondes) van de willekeurige casinorondes (tests/server/casino-rondes.js), poort 3351.
// De volle 20.000 (10 delen van 2.000) staan in tests/lang/casino-rondes-<nr>.test.js en draaien in npm run test:alles.
require('./casino-rondes').rondesTest(1, 3351, { rondes: 500 });
