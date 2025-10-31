from flask import Flask, render_template, request, jsonify, send_file
from PIL import Image, ImageFilter
import numpy as np
import io
import base64
from scipy.ndimage import gaussian_filter

app = Flask(__name__)

def generate_gaussian_kernel(size, sigma):
    """Generate a normalized Gaussian kernel"""
    kernel = np.zeros((size, size))
    mean = size // 2
    
    for x in range(size):
        for y in range(size):
            exponent = -((x - mean)**2 + (y - mean)**2) / (2 * sigma**2)
            kernel[x, y] = np.exp(exponent) / (2 * np.pi * sigma**2)
    
    # Normalize
    kernel = kernel / np.sum(kernel)
    return kernel

def apply_gaussian_filter(image_data, kernel_size, sigma):
    """Apply Gaussian filter to image"""
    # Convert image to numpy array
    img = Image.open(io.BytesIO(image_data))
    img_array = np.array(img)
    
    # Apply Gaussian filter to each channel
    if len(img_array.shape) == 3:  # RGB image
        filtered = np.zeros_like(img_array)
        for i in range(img_array.shape[2]):
            filtered[:, :, i] = gaussian_filter(img_array[:, :, i], sigma=sigma)
    else:  # Grayscale image
        filtered = gaussian_filter(img_array, sigma=sigma)
    
    # Convert back to image
    filtered_img = Image.fromarray(filtered.astype(np.uint8))
    
    # Convert to base64 for sending to frontend
    buffer = io.BytesIO()
    filtered_img.save(buffer, format='PNG')
    buffer.seek(0)
    img_base64 = base64.b64encode(buffer.getvalue()).decode()
    
    return img_base64

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/process', methods=['POST'])
def process_image():
    try:
        if 'image' not in request.files:
            return jsonify({'error': 'No image provided'}), 400
        
        image_file = request.files['image']
        kernel_size = int(request.form.get('kernel_size', 5))
        sigma = float(request.form.get('sigma', 1.0))
        
        # Ensure kernel size is odd
        if kernel_size % 2 == 0:
            kernel_size += 1
        
        # Read image data
        image_data = image_file.read()
        
        # Apply filter
        filtered_base64 = apply_gaussian_filter(image_data, kernel_size, sigma)
        
        return jsonify({
            'success': True,
            'filtered_image': f'data:image/png;base64,{filtered_base64}',
            'kernel_size': kernel_size,
            'sigma': sigma
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/download', methods=['POST'])
def download_image():
    try:
        data = request.get_json()
        image_data = data['image'].split(',')[1]  # Remove data:image/png;base64, prefix
        kernel_size = data.get('kernel_size', 5)
        sigma = data.get('sigma', 1.0)
        
        # Decode base64 image
        img_bytes = base64.b64decode(image_data)
        
        # Create filename
        filename = f'gaussian_filter_k{kernel_size}_s{sigma}.png'
        
        return send_file(
            io.BytesIO(img_bytes),
            mimetype='image/png',
            as_attachment=True,
            download_name=filename
        )
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)