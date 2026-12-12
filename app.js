const imageInput = document.querySelector('#imageInput');
const dropZone = document.querySelector('#dropZone');
const fileName = document.querySelector('#fileName');
const previewWrap = document.querySelector('#previewWrap');
const preview = document.querySelector('#preview');
const removeImage = document.querySelector('#removeImage');
const checkButton = document.querySelector('#checkButton');
const result = document.querySelector('#result');
const gameName = document.querySelector('#gameName');
const gameConcept = document.querySelector('#gameConcept');
const originalGameName = document.querySelector('#originalGameName');
const originalConcept = document.querySelector('#originalConcept');
const unknownOriginal = document.querySelector('#unknownOriginal');
const referenceInput = document.querySelector('#referenceInput');
const referenceDropZone = document.querySelector('#referenceDropZone');
const referenceFileName = document.querySelector('#referenceFileName');
const referencePreviewWrap = document.querySelector('#referencePreviewWrap');
const referencePreview = document.querySelector('#referencePreview');
const removeReference = document.querySelector('#removeReference');
const history = document.querySelector('#history');

let selectedFile = null;
let referenceFile = null;

function setFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  selectedFile = file;
  fileName.textContent = file.name;
  preview.src = URL.createObjectURL(file);
  previewWrap.classList.remove('hidden');
  checkButton.disabled = false;
  result.classList.add('hidden');
}

function wireDropZone(zone, handler) {
  ['dragenter', 'dragover'].forEach((eventName) => zone.addEventListener(eventName, (event) => {
    event.preventDefault();
    zone.classList.add('dragging');
  }));
  ['dragleave', 'drop'].forEach((eventName) => zone.addEventListener(eventName, (event) => {
    event.preventDefault();
    zone.classList.remove('dragging');
  }));
  zone.addEventListener('drop', (event) => handler(event.dataTransfer.files[0]));
}

imageInput.addEventListener('change', (event) => setFile(event.target.files[0]));
wireDropZone(dropZone, setFile);

function setReference(file) {
  if (!file || !file.type.startsWith('image/')) return;
  referenceFile = file;
  referenceFileName.textContent = file.name;
  referencePreview.src = URL.createObjectURL(file);
  referencePreviewWrap.classList.remove('hidden');
}

referenceInput.addEventListener('change', (event) => setReference(event.target.files[0]));
wireDropZone(referenceDropZone, setReference);

function clearFile() {
  selectedFile = null;
  imageInput.value = '';
  preview.src = '';
  fileName.textContent = 'No image selected';
  previewWrap.classList.add('hidden');
  checkButton.disabled = true;
  result.classList.add('hidden');
}

removeImage.addEventListener('click', clearFile);
removeReference.addEventListener('click', () => {
  referenceFile = null;
  referenceInput.value = '';
  referencePreview.src = '';
  referenceFileName.textContent = 'No comparison image selected';
  referencePreviewWrap.classList.add('hidden');
  result.classList.add('hidden');
});
document.querySelector('#scanAgain').addEventListener('click', () => {
  result.classList.add('hidden');
  checkButton.focus();
});

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = URL.createObjectURL(file);
  });
}

async function imageFeatures(file) {
  const image = await loadImage(file);
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, 16, 16);
  const pixels = context.getImageData(0, 0, 16, 16).data;
  const brightness = [];
  const colorBins = new Array(12).fill(0);
  let edgeTotal = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const red = pixels[i];
    const green = pixels[i + 1];
    const blue = pixels[i + 2];
    brightness.push((red * 0.299) + (green * 0.587) + (blue * 0.114));
    colorBins[Math.min(3, Math.floor(red / 64))] += 1;
    colorBins[4 + Math.min(3, Math.floor(green / 64))] += 1;
    colorBins[8 + Math.min(3, Math.floor(blue / 64))] += 1;
  }
  const average = brightness.reduce((sum, value) => sum + value, 0) / brightness.length;
  for (let index = 1; index < brightness.length; index += 1) edgeTotal += Math.abs(brightness[index] - brightness[index - 1]);
  const colorTotal = colorBins.reduce((sum, value) => sum + value, 0);
  return {
    hash: brightness.map((value) => value >= average),
    colors: colorBins.map((value) => value / colorTotal),
    edgeDensity: edgeTotal / (brightness.length * 255),
    aspectRatio: image.width / image.height
  };
}

async function similarityScore(firstFile, secondFile) {
  const [first, second] = await Promise.all([imageFeatures(firstFile), imageFeatures(secondFile)]);
  const hashMatches = first.hash.reduce((count, bit, index) => count + (bit === second.hash[index] ? 1 : 0), 0) / first.hash.length;
  const colorSimilarity = 1 - (first.colors.reduce((total, value, index) => total + Math.abs(value - second.colors[index]), 0) / 2);
  const edgeSimilarity = 1 - Math.min(1, Math.abs(first.edgeDensity - second.edgeDensity) * 5);
  const aspectSimilarity = 1 - Math.min(1, Math.abs(first.aspectRatio - second.aspectRatio));
  return Math.round(((hashMatches * 0.45) + (colorSimilarity * 0.25) + (edgeSimilarity * 0.15) + (aspectSimilarity * 0.15)) * 100);
}

function nameSimilarity(firstName, secondName) {
  const first = firstName.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const second = secondName.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (!first.length || !second.length) return null;
  const shared = first.filter((word) => second.includes(word)).length;
  return Math.round((shared / Math.max(first.length, second.length)) * 100);
}

function conceptSimilarity(firstConcept, secondConcept) {
  const first = firstConcept.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((word) => word.length > 2);
  const second = secondConcept.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((word) => word.length > 2);
  if (!first.length || !second.length) return null;
  const shared = first.filter((word) => second.includes(word)).length;
  return Math.round((shared / Math.max(new Set(first).size, new Set(second).size)) * 100);
}

function fileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function showSignals(items) {
  const signals = document.querySelector('#signals');
  signals.innerHTML = '';
  items.forEach((text) => {
    const item = document.createElement('div');
    item.className = 'signal';
    item.textContent = text;
    signals.appendChild(item);
  });
}

function renderHistory() {
  const checks = GameStore.list();
  history.innerHTML = checks.map((check) => `<div class="history-item"><div><strong>${escapeHtml(check.name || 'Unnamed game')}</strong><span>${escapeHtml(check.result)}</span></div><span class="history-score">${check.score}%</span></div>`).join('');
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}

function formatAIAnswer(value) {
  return escapeHtml(value)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

async function askServer(visualScore, titleScore, conceptScore) {
  if (window.location.hostname.endsWith('github.io')) {
    throw new Error('GitHub Pages hosts the page only. Deploy the Vercel server too to turn on AI checks.');
  }
  const payload = {
    suspectedName: gameName.value,
    originalName: originalGameName.value,
    suspectedConcept: gameConcept.value,
    originalConcept: originalConcept.value,
    originalUnknown: unknownOriginal.checked,
    visualScore,
    titleScore,
    conceptScore,
    suspectedImage: await fileAsDataUrl(selectedFile),
    originalImage: referenceFile ? await fileAsDataUrl(referenceFile) : null
  };
  const response = await fetch('/api/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error?.message || 'The AI could not answer. Please check the internet.');
  return body.answer;
}

checkButton.addEventListener('click', async () => {
  checkButton.disabled = true;
  checkButton.textContent = 'Thinking…';
  result.classList.remove('hidden');
  document.querySelector('#resultTitle').textContent = 'Thinking…';
  document.querySelector('#resultText').textContent = 'Checking the screenshots and asking the AI for a careful explanation.';
  document.querySelector('#confidence').textContent = 'Working';
  showSignals(['Comparing layout, colors, edges, shapes, proportions, and names…']);

  try {
    const visualScore = referenceFile ? await similarityScore(selectedFile, referenceFile) : null;
    const titleScore = nameSimilarity(gameName.value, originalGameName.value);
    const conceptScore = conceptSimilarity(gameConcept.value, originalConcept.value);
    const availableScores = [visualScore, titleScore, conceptScore].filter((score) => score !== null);
    const score = availableScores.length ? Math.round(availableScores.reduce((sum, value) => sum + value, 0) / availableScores.length) : 0;
    const aiAnswer = await askServer(visualScore, titleScore, conceptScore);
    const resultTitle = unknownOriginal.checked ? 'Original not identified yet' : score >= 80 ? 'Strong visual match' : score >= 50 ? 'Possible visual match' : 'Uncertain';
    document.querySelector('#resultTitle').textContent = resultTitle;
    document.querySelector('#resultText').innerHTML = formatAIAnswer(aiAnswer);
    document.querySelector('#confidence').textContent = unknownOriginal.checked ? 'Needs research' : visualScore === null ? 'Needs a comparison image' : `${score}% clue score`;
    showSignals([
      visualScore === null ? 'No original screenshot was provided.' : `Overall similarity clue: ${score}%.`,
      visualScore === null ? 'The AI used the submitted game description and safety rules.' : `Visual similarity: ${visualScore}%.${titleScore === null ? '' : ` Game-name similarity: ${titleScore}%.`}`,
      conceptScore === null ? 'No two concept descriptions were provided.' : `Concept similarity: ${conceptScore}%.`,
      unknownOriginal.checked ? 'To investigate: compare release dates, earliest public posts, official creator pages, and project evidence.' : 'Similar pictures do not prove copying, and different pictures do not prove originality.',
    ]);
    GameStore.save({ name: gameName.value || 'Unnamed game', result: resultTitle, score });
    renderHistory();
  } catch (error) {
    document.querySelector('#resultTitle').textContent = 'Could not finish the check';
    document.querySelector('#resultText').textContent = error.message || 'Please check the internet and try again.';
    document.querySelector('#confidence').textContent = 'No result';
    showSignals(['No game was labeled or punished.', 'Try again after checking that the local server is running.']);
  } finally {
    checkButton.disabled = false;
    checkButton.textContent = 'Check Game';
  }
});

renderHistory();
