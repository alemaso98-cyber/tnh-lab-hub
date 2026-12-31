window.FORMULATIONS_DATA = {
  baseLipids: [
    { name: "n/s", mw: 0, conc: null },
    { name: "16:0 PS", mw: 757.95, conc: 10 },
    { name: "18:2 PE", mw: 740.002, conc: 10 },
    { name: "18:0 PC (DSPC)", mw: 790.15, conc: 25 },
    { name: "14:0 PC (DMPC)", mw: 677.95, conc: null },
    { name: "18:1 TAP (DOTAP)", mw: 698.542, conc: 25 },
    { name: "18:1 (Δ9-Cis) PC (DOPC)", mw: 786.113, conc: 25 },
    { name: "18:1 PA (DOPA)", mw: 722.948, conc: 25 },
    { name: "18:1 (Δ9-Cis) PE (DOPE)", mw: 744.034, conc: 10 },
    { name: "DSPE-PEG-amine", mw: 2790.486, conc: 10 },
    { name: "DSPE-PEG-maleimide", mw: 2941.605, conc: 10 },
    { name: "Cholesterol (powder)", mw: 386.654, conc: 10 },
    { name: "16:0 SM (d18:1/16:0)", mw: 703.028, conc: 10 },
    { name: "Egg SM", mw: 710.965, conc: 25 }
  ],
  functionalizations: [
    { name: "n/s", mw: 0, conc: null },
    { name: "DSPE-PEG-maleimide-YSA", mw: 4392.34, conc: 21 },
    { name: "DSPE-PEG-maleimide-YSA-FITC", mw: 4894.79, conc: 21 },
    { name: "DSPE-PEG-maleimide-antiEGFR", mw: 2941.605, conc: 0.2 },
    { name: "DSPE-PEG-maleimide-antiCD38", mw: 2941.605, conc: 0.0304 }
  ],
  fluorophores: [
    { name: "n/s", mw: 0, conc: null },
    { name: "DiO", mw: 682.92, conc: 0.1 },
    { name: "DiD", mw: 1052.3, conc: 0.1 },
    { name: "DiR", mw: 1013.4, conc: 2.5 },
    { name: "DHPE-FL-BODIPY", mw: 1067.22, conc: 1 },
    { name: "18:1 TopFluor PE", mw: 1077.22, conc: 1 }
  ],
  presets: {
    "3C-": {
      slots: [
        { name: "18:1 PA (DOPA)", ratio: 0.5 },
        { name: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 0.1 },
        { name: "Cholesterol (powder)", ratio: 0.385 },
        { name: "n/s", ratio: 0 },
        { name: "DSPE-PEG-amine", ratio: 0.015 }
      ]
    },
    "3C+": {
      slots: [
        { name: "18:1 TAP (DOTAP)", ratio: 0.5 },
        { name: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 0.1 },
        { name: "Cholesterol (powder)", ratio: 0.385 },
        { name: "n/s", ratio: 0 },
        { name: "DSPE-PEG-amine", ratio: 0.015 }
      ]
    },
    "2CN": {
      slots: [
        { name: "n/s", ratio: 0 },
        { name: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 0.6 },
        { name: "Cholesterol (powder)", ratio: 0.385 },
        { name: "n/s", ratio: 0 },
        { name: "DSPE-PEG-amine", ratio: 0.015 }
      ]
    },
    "5TAP-PC": {
      slots: [
        { name: "18:1 TAP (DOTAP)", ratio: 0.05 },
        { name: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 0.935 },
        { name: "n/s", ratio: 0 },
        { name: "n/s", ratio: 0 },
        { name: "DSPE-PEG-amine", ratio: 0.015 }
      ]
    },
    "10TAP-PC": {
      slots: [
        { name: "18:1 TAP (DOTAP)", ratio: 0.1 },
        { name: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 0.885 },
        { name: "n/s", ratio: 0 },
        { name: "n/s", ratio: 0 },
        { name: "DSPE-PEG-amine", ratio: 0.015 }
      ]
    },
    "Mimic1": {
      slots: [
        { name: "18:1 PA (DOPA)", ratio: 0.17447 },
        { name: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 0.16703 },
        { name: "Cholesterol (powder)", ratio: 0.48668 },
        { name: "16:0 SM (d18:1/16:0)", ratio: 0.14367 },
        { name: "DSPE-PEG-amine", ratio: 0.02895 }
      ]
    },
    "Mimic1s": {
      slots: [
        { name: "18:1 PA (DOPA)", ratio: 0.174 },
        { name: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 0.181 },
        { name: "Cholesterol (powder)", ratio: 0.486 },
        { name: "Egg SM", ratio: 0.144 },
        { name: "DSPE-PEG-amine", ratio: 0.015 }
      ]
    },
    "Sph2": {
      note: "Da verificare: somma molare = 1.015",
      slots: [
        { name: "n/s", ratio: 0 },
        { name: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 0.2 },
        { name: "Cholesterol (powder)", ratio: 0.4 },
        { name: "Egg SM", ratio: 0.4 },
        { name: "DSPE-PEG-amine", ratio: 0.015 }
      ]
    },
    "Sph3": {
      note: "Da verificare: somma molare = 1.005",
      slots: [
        { name: "n/s", ratio: 0 },
        { name: "18:1 (Δ9-Cis) PC (DOPC)", ratio: 0.33 },
        { name: "n/s", ratio: 0 },
        { name: "Egg SM", ratio: 0.66 },
        { name: "DSPE-PEG-amine", ratio: 0.015 }
      ]
    }
  }
};
