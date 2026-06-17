// Central configuration for the whole pipeline.
// Every magic number lives here so the parser, compiler, renderer and the
// authoring tools all read from a single source of truth.

export const CONFIG = Object.freeze({
  appVersion: "0.1.0",
  astVersion: "glyph-ast/1",

  // ---- Input capture --------------------------------------------------------
  input: {
    minPointDistance: 1.4, // canvas px between retained points
    minStrokeLength: 7, // canvas px; shorter strokes are discarded
    smoothingPasses: 1, // [0.25, 0.5, 0.25] kernel passes
    pressureDefault: 0.5,
    eraserRadius: 24 // canvas px; strokes touched within this radius are erased
  },

  // ---- Ring detection -------------------------------------------------------
  ring: {
    minRadius: 70, // canvas px
    minSeedLengthPx: 130, // a stroke must be this long to seed a circle fit
    foundCompleteness: 0.52, // angular coverage to accept an open ring
    minRoundness: 0.36,
    binCount: 96, // angular histogram resolution (3.75 deg/bin)
    openCoverageHalfWidthPx: 12, // proximity tolerance for "on the ring"
    activationCompletenessFloor: 0.64, // prior open ring must reach this to "arm"
    dedupeCenterDistanceRatio: 0.22, // merge candidates within 22% of avg radius
    dedupeRadiusRatio: 0.18,
    nearRatio: 0.45 // fraction of points near a fitted circle to attach a stroke
  },

  // ---- Topological closure (flood fill) ------------------------------------
  floodFill: {
    cellSizePx: 1,
    paddingPx: 18,
    strokeRadiusPx: 3,
    sampleStepPx: 0.75,
    minEnclosedAreaPx: 3500,
    minEnclosedAreaRatio: 0.08,
    maxNormalizedRmse: 0.18,
    minPerfection: 0.28
  },

  // ---- Concentric layers (radiusNorm buckets) ------------------------------
  layers: {
    centerMax: 0.32,
    middleMax: 0.66,
    outerMax: 0.94,
    boundaryMax: 1.06,
    boundaryTolerance: 0.055
  },

  // ---- Stroke grouping into symbol candidates ------------------------------
  symbols: {
    bboxPaddingNorm: 0.035,
    centerDistanceNorm: 0.2,
    endpointDistanceNorm: 0.085,
    maxSymbolSizeNorm: 0.52,
    radialFacingThresholdDeg: 48
  },

  // ---- Template rasterization + matching -----------------------------------
  template: {
    inkSize: 40, // raster grid is inkSize x inkSize
    coreRadius: 1,
    softRadius: 2,
    looseRadius: 4,
    candidateSamplesPerStroke: 40,
    templateSamplesPerStroke: 32,
    regionGridSize: 10,
    rotationStabilityMargin: 0.018, // confidence penalty per rotated degree
    rotationStepsInvariant: 8, // 0..315 in 45 deg steps when rotation invariant
    weights: {
      explained: 0.32,
      coverage: 0.32,
      softDice: 0.14,
      cellCoverage: 0.16,
      forbidden: 0.06
    }
  },

  // ---- Recognition ----------------------------------------------------------
  recognition: {
    minConfidence: 0.48,
    ambiguityGap: 0.045,
    messyNeatnessFloor: 0.5, // below this a recognized symbol is "valid_messy"
    sizeNormMin: 0.045,
    sizeNormMax: 0.46,
    unexplainedInkContamination: 0.34,
    forbiddenInkContamination: 0.42,
    incompleteInkPenalty: 0.75,
    contaminationPenalty: 0.7,
    blend: {
      ink: 0.68,
      structural: 0.13,
      layer: 0.1,
      size: 0.04,
      neatness: 0.05
    }
  },

  // ---- Sign canonical pose + rotation --------------------------------------
  sign: {
    canonicalAngleDeg: 270, // signs authored at the bottom of the ring
    rotationToleranceDeg: 15
  },

  // ---- Compiler -------------------------------------------------------------
  compiler: {
    minimumPrimarySigilConfidence: 0.62,
    primarySigilAmbiguityGap: 0.05,
    supportedElements: ["fire", "water", "wind", "earth", "light", "ice", "lightning"],
    centerLayerSelectionBonus: 0.12,
    innerLayerSelectionBonus: 0.06,
    innerLayerRadiusNorm: 0.45,
    duration: {
      minSeconds: 0.65,
      maxSeconds: 8.5,
      secondsScale: 6.4,
      qualityWeight: 0.35,
      neatnessWeight: 0.65,
      curve: 1.45
    },
    direction: {
      maxComponentTiltDeg: 82,
      forceTiltMaxDeg: 76,
      minSurfaceMagnitude: 0.001
    },
    physics: {
      levitationGravityScale: 0.42
    }
  },

  // ---- Rendering ------------------------------------------------------------
  renderer: {
    inkColor: "#241b16",
    guideColor: "rgba(92, 74, 54, 0.28)",
    paperTop: "#f4ead2",
    paperMid: "#eaddbf",
    paperBottom: "#dfceaa",
    particleBaseCount: 130,
    particleCap: 360,
    targetFrameMs: 16.6667,
    emissionFadeMs: 420,
    effectSize: {
      baseScale: 1.28,
      sigilSizeInfluence: 2.1,
      minScale: 1,
      maxScale: 2.35
    }
  },

  // ---- Canvas ---------------------------------------------------------------
  canvas: {
    width: 1200,
    height: 800
  }
});

export default CONFIG;
