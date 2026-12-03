const fileInput = document.getElementById("fileInput");
const fileName = document.getElementById("fileName");
const sampleBtn = document.getElementById("useSampleBtn");
const processBtn = document.getElementById("processBtn");
const statusMessage = document.getElementById("statusMessage");
const resultsTableBody = document.getElementById("resultsTableBody");
const summaryContent = document.getElementById("summaryContent");
const explanationsContent = document.getElementById("explanationsContent");
const languageSelect = document.getElementById("languageSelect");
const reviewText = document.getElementById("reviewText");
const saveReview = document.getElementById("saveReview");
const downloadReport = document.getElementById("downloadReport");

let currentResults = [];
let extractedText = "";
let currentLanguage = "en";

// Set the PDF.js worker URL once, at module load, before any getDocument() call.
// The worker version must match the main library version exactly.
// Deferring this inside readPDF() means the worker context can initialise
// before workerSrc is assigned, which silently kills text extraction.
(function initialisePdfWorker() {
  if (window.pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  } else {
    // pdf.js loads asynchronously; set it once the script tag fires its load event.
    const pdfScript = document.querySelector(
      'script[src*="pdf.min.js"]'
    );
    if (pdfScript) {
      pdfScript.addEventListener("load", () => {
        if (window.pdfjsLib) {
          pdfjsLib.GlobalWorkerOptions.workerSrc =
            "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        }
      });
    }
  }
}());

const sampleResults = [
  {
    test: "Hemoglobin",
    value: 13.5,
    unit: "g/dL",
    range: "12.0 - 16.0",
    low: 12,
    high: 16
  },
  {
    test: "White Blood Cells",
    value: 7500,
    unit: "cells/µL",
    range: "4000 - 11000",
    low: 4000,
    high: 11000
  },
  {
    test: "Platelets",
    value: 250000,
    unit: "cells/µL",
    range: "150000 - 450000",
    low: 150000,
    high: 450000
  },
  {
    test: "Blood Glucose",
    value: 95,
    unit: "mg/dL",
    range: "70 - 100",
    low: 70,
    high: 100
  },
  {
    test: "Total Cholesterol",
    value: 180,
    unit: "mg/dL",
    range: "Below 200",
    low: 0,
    high: 200
  },
  {
    test: "Vitamin D",
    value: 30,
    unit: "ng/mL",
    range: "20 - 50",
    low: 20,
    high: 50
  },
  {
    test: "Calcium",
    value: 9.5,
    unit: "mg/dL",
    range: "8.5 - 10.5",
    low: 8.5,
    high: 10.5
  },
  {
    test: "Creatinine",
    value: 0.9,
    unit: "mg/dL",
    range: "0.6 - 1.2",
    low: 0.6,
    high: 1.2
  },
  {
    test: "Sodium",
    value: 140,
    unit: "mmol/L",
    range: "135 - 145",
    low: 135,
    high: 145
  },
  {
    test: "Potassium",
    value: 4.2,
    unit: "mmol/L",
    range: "3.5 - 5.1",
    low: 3.5,
    high: 5.1
  }
];

const translations = {
  en: {
    title: "Report Explanation",
    summary: "Here is a simple overview of the sample report.",
    normal: "Within sample range",
    review: "Outside sample range",
    explanation: "This value should be discussed with a healthcare professional.",
    note: "These are demonstration values, not a real medical report."
  },
  kn: {
    title: "ವರದಿ ವಿವರಣೆ",
    summary: "ಇದು ಮಾದರಿ ವರದಿಯ ಸರಳ ವಿವರಣೆ.",
    normal: "ಮಾದರಿ ಮಿತಿಯೊಳಗೆ",
    review: "ಮಾದರಿ ಮಿತಿಯ ಹೊರಗೆ",
    explanation: "ಈ ಮೌಲ್ಯದ ಬಗ್ಗೆ ಆರೋಗ್ಯ ತಜ್ಞರೊಂದಿಗೆ ಚರ್ಚಿಸಿ.",
    note: "ಇವು ಮಾದರಿ ಮೌಲ್ಯಗಳು ಮಾತ್ರ."
  },
  te: {
    title: "నివేదిక వివరణ",
    summary: "ఇది నమూనా నివేదిక యొక్క సరళమైన వివరణ.",
    normal: "నమూనా పరిధిలో ఉంది",
    review: "నమూనా పరిధికి బయట ఉంది",
    explanation: "ఈ విలువ గురించి ఆరోగ్య నిపుణులతో చర్చించండి.",
    note: "ఇవి కేవలం నమూనా విలువలు మాత్రమే."
  }
};

function setStatus(message) {
  statusMessage.textContent = message;
}

function showSampleReport() {
  currentResults = sampleResults.map(item => ({ ...item }));
  currentLanguage = languageSelect.value;
  displayResults();

  document.getElementById("results").scrollIntoView({
    behavior: "smooth"
  });

  setStatus("Sample report loaded successfully!");
}

sampleBtn.addEventListener("click", showSampleReport);

fileInput.addEventListener("change", () => {
  const file = fileInput.files[0];

  if (!file) {
    fileName.textContent = "No file selected";
    return;
  }

  fileName.textContent = "Selected: " + file.name;
  setStatus("File selected. Click Explain My Report.");
});

processBtn.addEventListener("click", async () => {
  const file = fileInput.files[0];

  if (!file) {
    setStatus("Please select a PDF or image first.");
    return;
  }

  processBtn.disabled = true;
  setStatus("Reading your file. Please wait...");

  try {
    if (file.type === "application/pdf") {
      extractedText = await readPDF(file);
    } else if (file.type.startsWith("image/")) {
      extractedText = await readImage(file);
    } else {
      throw new Error("Please upload a PDF or image file.");
    }

    if (!extractedText.trim()) {
      // This is a genuine extraction failure — give a specific, actionable message.
      if (file.type === "application/pdf") {
        throw new Error(
          "No selectable text was found in this PDF. " +
          "The file may be a scanned image PDF. " +
          "Try uploading a JPG or PNG scan instead so OCR can be used, " +
          "or use a PDF that contains selectable text."
        );
      } else {
        throw new Error(
          "No text could be read from this image. " +
          "Make sure the image is clear, well-lit, and not rotated."
        );
      }
    }

    currentResults = parseLabResults(extractedText);

    if (currentResults.length === 0) {
      // Text was extracted successfully but none of the supported test names
      // were recognised. Log the full text so the developer can see what was
      // extracted and add patterns if needed.
      console.warn(
        "[LabExplain] Text extracted but no supported tests matched.\n" +
        "Full extracted text:\n" + extractedText
      );
      setStatus(
        "Text was extracted from the PDF, but no recognised test names were found. " +
        "Check the browser console (F12) to see what was extracted. " +
        "Try the sample report to see a working example."
      );
      return;
    }

    currentLanguage = languageSelect.value;
    displayResults();
    setStatus("Report text processed. Please check the extracted values carefully.");
  } catch (error) {
    console.error(error);
    setStatus("Error: " + error.message);
  } finally {
    processBtn.disabled = false;
  }
});

async function readPDF(file) {
  // Guard: library must be present (loaded from CDN in <head>).
  if (!window.pdfjsLib) {
    throw new Error(
      "PDF.js library did not load. Check your internet connection and reload the page."
    );
  }

  // Ensure the worker is set even if the module-level initialiser ran before
  // pdfjsLib was available (e.g. very slow CDN response).
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  // Root cause fix #1: pdf.js v3+ requires a Uint8Array, not a raw ArrayBuffer.
  // Passing a raw ArrayBuffer causes getDocument() to silently produce a document
  // with no readable text content, so text always comes back empty.
  const arrayBuffer = await file.arrayBuffer();
  const typedArray = new Uint8Array(arrayBuffer);

  let pdf;
  try {
    pdf = await pdfjsLib.getDocument({ data: typedArray }).promise;
  } catch (pdfError) {
    throw new Error(
      "Could not open the PDF. It may be password-protected, corrupted, or not a valid PDF file. (" +
        pdfError.message +
      ")"
    );
  }

  if (pdf.numPages === 0) {
    throw new Error(
      "The PDF has no pages. Please check the file and try again."
    );
  }

  let fullText = "";

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    // Root cause fix #2: PDF.js items include both TextItem objects (which have
    // a .str property) and MarkedContent objects (which do not). Joining without
    // filtering produces "undefined" tokens that corrupt pattern matching.
    // Only keep items that have a non-empty string.
    const pageText = content.items
      .filter(item => typeof item.str === "string" && item.str.length > 0)
      .map(item => item.str)
      .join(" ");

    fullText += pageText + "\n";
  }

  // Log the raw extracted text to the browser console so developers can
  // inspect it when the parser does not recognise any tests.
  console.log(
    "[LabExplain] PDF extraction complete. Pages:", pdf.numPages,
    "\nExtracted text preview (first 500 chars):\n",
    fullText.slice(0, 500)
  );

  return fullText;
}

async function readImage(file) {
  if (!window.Tesseract) {
    throw new Error("OCR library did not load. Check your internet connection.");
  }

  const result = await Tesseract.recognize(file, "eng", {
    logger: message => {
      if (message.status === "recognizing text") {
        setStatus(
          "Reading image: " + Math.round(message.progress * 100) + "%"
        );
      }
    }
  });

  return result.data.text;
}

// Recognizes a small set of common test names.
// Extracted values must always be checked against the original report.
function parseLabResults(text) {
  const supportedTests = [
    {
      name: "Hemoglobin",
      patterns: [/hemoglobin|haemoglobin/i],
      unit: "g/dL",
      range: "Check your laboratory's reference range"
    },
    {
      name: "White Blood Cells",
      patterns: [/white blood cells|wbc|total leucocyte count/i],
      unit: "cells/µL",
      range: "Check your laboratory's reference range"
    },
    {
      name: "Platelets",
      patterns: [/platelets|platelet count/i],
      unit: "cells/µL",
      range: "Check your laboratory's reference range"
    },
    {
      name: "Blood Glucose",
      patterns: [/blood glucose|fasting glucose|glucose/i],
      unit: "mg/dL",
      range: "Check your laboratory's reference range"
    },
    {
      name: "Total Cholesterol",
      patterns: [/total cholesterol|cholesterol/i],
      unit: "mg/dL",
      range: "Check your laboratory's reference range"
    },
    {
      name: "Vitamin D",
      patterns: [/vitamin d|25-oh vitamin d/i],
      unit: "ng/mL",
      range: "Check your laboratory's reference range"
    },
    {
      name: "Calcium",
      patterns: [/calcium/i],
      unit: "mg/dL",
      range: "Check your laboratory's reference range"
    },
    {
      name: "Creatinine",
      patterns: [/creatinine/i],
      unit: "mg/dL",
      range: "Check your laboratory's reference range"
    },
    {
      name: "Sodium",
      patterns: [/sodium/i],
      unit: "mmol/L",
      range: "Check your laboratory's reference range"
    },
    {
      name: "Potassium",
      patterns: [/potassium/i],
      unit: "mmol/L",
      range: "Check your laboratory's reference range"
    }
  ];

  const found = [];

  for (const test of supportedTests) {
    for (const pattern of test.patterns) {
      const match = text.match(
        new RegExp(
          pattern.source + "[^\\d\\n]{0,40}([0-9]+(?:\\.[0-9]+)?)",
          "i"
        )
      );

      if (match) {
        found.push({
          test: test.name,
          value: Number(match[1]),
          unit: test.unit,
          range: test.range,
          low: null,
          high: null,
          needsReview: true
        });
        break;
      }
    }
  }

  return found;
}

function displayResults() {
  const language = translations[currentLanguage] || translations.en;

  resultsTableBody.innerHTML = "";
  explanationsContent.innerHTML = "";

  summaryContent.textContent =
    language.summary + " " + language.note;

  currentResults.forEach(item => {
    let status = "Review";

    if (
      Number.isFinite(item.low) &&
      Number.isFinite(item.high) &&
      item.value >= item.low &&
      item.value <= item.high
    ) {
      status = language.normal;
    } else if (
      Number.isFinite(item.low) &&
      Number.isFinite(item.high)
    ) {
      status = language.review;
    }

    const row = document.createElement("tr");

    [
      item.test,
      item.value,
      item.unit,
      item.range,
      status
    ].forEach((value, index) => {
      const cell = document.createElement("td");
      cell.textContent = value;

      if (index === 4) {
        cell.className =
          status === language.normal ? "normal" : "review";
      }

      row.appendChild(cell);
    });

    resultsTableBody.appendChild(row);

    const explanation = document.createElement("div");
    explanation.className = "explanation";

    explanation.textContent =
      item.test + ": " + language.explanation;

    explanationsContent.appendChild(explanation);
  });
}

languageSelect.addEventListener("change", () => {
  currentLanguage = languageSelect.value;

  if (currentResults.length > 0) {
    displayResults();
  }
});

saveReview.addEventListener("click", () => {
  try {
    localStorage.setItem("labExplainNotes", reviewText.value);
    setStatus("Your notes have been saved in this browser.");
  } catch (error) {
    setStatus("Notes could not be saved in this browser.");
  }
});

try {
  reviewText.value = localStorage.getItem("labExplainNotes") || "";
} catch (error) {
  reviewText.value = "";
}

downloadReport.addEventListener("click", () => {
  if (currentResults.length === 0) {
    setStatus("Please load a report before downloading.");
    return;
  }

  const lines = [
    "LabExplain AI - Report Summary",
    "Educational demonstration only",
    "",
    "Test, Result, Unit, Reference Range"
  ];

  currentResults.forEach(item => {
    lines.push(
      [
        item.test,
        item.value,
        item.unit,
        item.range
      ].join(", ")
    );
  });

  lines.push("");
  lines.push(
    "Please check all values against the original laboratory report."
  );

  const blob = new Blob([lines.join("\n")], {
    type: "text/plain"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "LabExplain-Report.txt";
  link.click();

  URL.revokeObjectURL(url);
  setStatus("Report downloaded.");
});