// Global variables
let currentImage = null;
let kernelSize = 5;
let sigma = 1.0;

// DOM elements
const uploadArea = document.getElementById('upload-area');
const imageInput = document.getElementById('image-input');
const newImageInput = document.getElementById('new-image-input');
const comparisonArea = document.getElementById('comparison-area');
const originalCanvas = document.getElementById('original-canvas');
const filteredCanvas = document.getElementById('filtered-canvas');
const processingText = document.getElementById('processing-text');
const kernelSlider = document.getElementById('kernel-slider');
const sigmaSlider = document.getElementById('sigma-slider');
const kernelValue = document.getElementById('kernel-value');
const kernelValue2 = document.getElementById('kernel-value-2');
const sigmaValue = document.getElementById('sigma-value');
const downloadBtn = document.getElementById('download-btn');
const sizeButtons = document.querySelectorAll('.size-btn');

// Event listeners
uploadArea.addEventListener('click', () => imageInput.click());
imageInput.addEventListener('change', handleImageUpload);
newImageInput.addEventListener('change', handleImageUpload);
kernelSlider.addEventListener('input', handleKernelChange);
sigmaSlider.addEventListener('input', handleSigmaChange);
downloadBtn.addEventListener('click', handleDownload);

sizeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const size = parseInt(btn.dataset.size);
        kernelSlider.value = size;
        handleKernelChange();
        updateActiveButton(size);
    });
});

// Handle image upload
function handleImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
            currentImage = img;
            drawOriginal(img);
            uploadArea.classList.add('hidden');
            comparisonArea.classList.remove('hidden');
            processImage();
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
}

// Draw original image
function drawOriginal(img) {
    const ctx = originalCanvas.getContext('2d');
    const maxWidth = 600;
    const scale = Math.min(1, maxWidth / img.width);
    originalCanvas.width = img.width * scale;
    originalCanvas.height = img.height * scale;
    ctx.drawImage(img, 0, 0, originalCanvas.width, originalCanvas.height);
}

// Process image with Gaussian filter
async function processImage() {
    if (!currentImage) return;

    processingText.classList.remove('hidden');

    const formData = new FormData();
    
    // Convert canvas to blob
    originalCanvas.toBlob(async (blob) => {
        formData.append('image', blob);
        formData.append('kernel_size', kernelSize);
        formData.append('sigma', sigma);

        try {
            const response = await fetch('/process', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (data.success) {
                const img = new Image();
                img.onload = () => {
                    const ctx = filteredCanvas.getContext('2d');
                    filteredCanvas.width = originalCanvas.width;
                    filteredCanvas.height = originalCanvas.height;
                    ctx.drawImage(img, 0, 0);
                    processingText.classList.add('hidden');
                };
                img.src = data.filtered_image;
            } else {
                alert('Error processing image: ' + data.error);
                processingText.classList.add('hidden');
            }
        } catch (error) {
            console.error('Error:', error);
            alert('Error processing image');
            processingText.classList.add('hidden');
        }
    }, 'image/png');
}

// Handle kernel size change
function handleKernelChange() {
    kernelSize = parseInt(kernelSlider.value);
    // Ensure odd number
    if (kernelSize % 2 === 0) {
        kernelSize += 1;
        kernelSlider.value = kernelSize;
    }
    kernelValue.textContent = kernelSize;
    kernelValue2.textContent = kernelSize;
    updateActiveButton(kernelSize);
    processImage();
}

// Handle sigma change
function handleSigmaChange() {
    sigma = parseFloat(sigmaSlider.value);
    sigmaValue.textContent = sigma.toFixed(1);
    processImage();
}

// Update active button
function updateActiveButton(size) {
    sizeButtons.forEach(btn => {
        if (parseInt(btn.dataset.size) === size) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

// Handle download
async function handleDownload() {
    const imageData = filteredCanvas.toDataURL('image/png');
    
    try {
        const response = await fetch('/download', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                image: imageData,
                kernel_size: kernelSize,
                sigma: sigma
            })
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `gaussian_filter_k${kernelSize}_s${sigma}.png`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } else {
            alert('Error downloading image');
        }
    } catch (error) {
        console.error('Error:', error);
        alert('Error downloading image');
    }
}