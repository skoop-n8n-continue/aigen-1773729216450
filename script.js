document.addEventListener('DOMContentLoaded', () => {
    // --- Data ---
    const storesData = [
        { id: 's1', name: "Francesca's", category: 'fashion', icon: 'fa-tshirt', color: 'var(--cat-fashion)' },
        { id: 's2', name: 'Sunglass Hut', category: 'fashion', icon: 'fa-glasses', color: 'var(--cat-fashion)' },
        { id: 's3', name: 'Helzberg Diamonds', category: 'jewelry', icon: 'fa-gem', color: 'var(--cat-jewelry)' },
        { id: 's4', name: 'Vans', category: 'fashion', icon: 'fa-shoe-prints', color: 'var(--cat-fashion)' },
        { id: 's5', name: 'Imagination Playground', category: 'services', icon: 'fa-child', color: 'var(--cat-services)' },
        { id: 's6', name: 'Brighton', category: 'jewelry', icon: 'fa-gem', color: 'var(--cat-jewelry)' },
        { id: 's7', name: 'Dining Oasis', category: 'dining', icon: 'fa-utensils', color: 'var(--cat-dining)' }
    ];

    // --- State ---
    let currentCategory = 'all';
    let searchQuery = '';
    let selectedStoreId = null;

    // Map state for panning/zooming
    let scale = 1;
    let translateX = 0;
    let translateY = 0;
    let isDragging = false;
    let startX = 0;
    let startY = 0;

    // Nodes
    const storeListEl = document.getElementById('storeList');
    const searchInput = document.getElementById('searchInput');
    const categoryBtns = document.querySelectorAll('.category-btn');

    // Map Nodes
    const svgWrapper = document.getElementById('svgWrapper');
    const mapContainer = document.getElementById('mapContainer');
    const svgElements = document.querySelectorAll('.store');
    const pathLayer = document.getElementById('path-layer');

    // Controls
    const zoomInBtn = document.getElementById('zoomIn');
    const zoomOutBtn = document.getElementById('zoomOut');
    const resetViewBtn = document.getElementById('resetView');

    // Overlay Nodes
    const overlay = document.getElementById('storeInfoOverlay');
    const closeOverlayBtn = document.getElementById('closeStoreInfo');
    const infoStoreName = document.getElementById('infoStoreName');
    const infoStoreCategory = document.getElementById('infoStoreCategory');
    const btnTakeMeThere = document.getElementById('btnTakeMeThere');

    // --- Initialization ---
    init();

    function init() {
        renderStoreList();
        attachEventListeners();
        setupMapInteractions();
    }

    // --- Core Logic ---

    function renderStoreList() {
        storeListEl.innerHTML = '';
        const filteredStores = storesData.filter(store => {
            const matchesCategory = currentCategory === 'all' || store.category === currentCategory;
            const matchesSearch = store.name.toLowerCase().includes(searchQuery.toLowerCase());
            return matchesCategory && matchesSearch;
        });

        if (filteredStores.length === 0) {
            storeListEl.innerHTML = '<li style="padding: 20px; text-align: center; color: var(--text-light);">No stores found.</li>';
            return;
        }

        filteredStores.forEach(store => {
            const li = document.createElement('li');
            li.className = `store-item ${selectedStoreId === store.id ? 'active' : ''}`;
            li.dataset.id = store.id;

            li.innerHTML = `
                <div class="store-item-info">
                    <h3>${store.name}</h3>
                    <p>${store.category}</p>
                </div>
                <div class="store-item-icon" style="background-color: ${store.color}">
                    <i class="fas ${store.icon}"></i>
                </div>
            `;

            li.addEventListener('click', () => selectStore(store.id));
            storeListEl.appendChild(li);
        });

        updateMapHighlight();
    }

    function selectStore(id) {
        selectedStoreId = id;
        renderStoreList(); // Update active state in list
        showStoreInfo(id);

        // Find store in SVG
        const storeSvg = document.querySelector(`.store[data-id="${id}"]`);
        if (storeSvg) {
            // Get transform to center it
            const transform = storeSvg.getAttribute('transform');
            const match = transform.match(/translate\(([\d.-]+),\s*([\d.-]+)\)/);
            if (match) {
                const x = parseFloat(match[1]);
                const y = parseFloat(match[2]);

                // Animate to location slightly
                focusOnPoint(x + 100, y + 100);
            }
        }
    }

    function showStoreInfo(id) {
        const store = storesData.find(s => s.id === id);
        if (!store) return;

        infoStoreName.textContent = store.name;
        infoStoreCategory.textContent = store.category;
        infoStoreCategory.className = `category-badge ${store.category}`;

        overlay.classList.add('show');

        // Clear any active paths when showing new store
        pathLayer.innerHTML = '';
    }

    function hideStoreInfo() {
        selectedStoreId = null;
        overlay.classList.remove('show');
        pathLayer.innerHTML = '';
        renderStoreList();
    }

    function updateMapHighlight() {
        // Highlight active category/search on map
        svgElements.forEach(el => {
            const id = el.dataset.id;
            const store = storesData.find(s => s.id === id);

            if (!store) return;

            const matchesCategory = currentCategory === 'all' || store.category === currentCategory;
            const matchesSearch = store.name.toLowerCase().includes(searchQuery.toLowerCase());

            if (matchesCategory && matchesSearch) {
                el.classList.remove('inactive');
            } else {
                el.classList.add('inactive');
            }

            if (selectedStoreId === id) {
                el.classList.add('active');
            } else {
                el.classList.remove('active');
            }
        });
    }

    function drawPathToStore(id) {
        const storeSvg = document.querySelector(`.store[data-id="${id}"]`);
        if (!storeSvg) return;

        const transform = storeSvg.getAttribute('transform');
        const match = transform.match(/translate\(([\d.-]+),\s*([\d.-]+)\)/);

        if (match) {
            const targetX = parseFloat(match[1]) + 80; // approximate center x
            const targetY = parseFloat(match[2]) + 150; // approximate entry point y

            // Kiosk location is around 600, 580
            const startX = 600;
            const startY = 580;

            // Simple curved path
            // Move to start, curve to target
            const midX = (startX + targetX) / 2;
            const midY = (startY + targetY) / 2 + 100; // Curve outward

            const pathData = `M ${startX},${startY} Q ${midX},${midY} ${targetX},${targetY}`;

            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute('d', pathData);
            path.setAttribute('fill', 'none');
            path.setAttribute('stroke', '#e74c3c');
            path.setAttribute('stroke-width', '8');
            path.setAttribute('stroke-linecap', 'round');
            path.setAttribute('class', 'path-line');

            pathLayer.innerHTML = ''; // clear previous
            pathLayer.appendChild(path);

            // Zoom out slightly to see the whole path
            resetMapView();
        }
    }

    // --- Map Interactions (Pan & Zoom) ---
    function setupMapInteractions() {
        // Panning
        mapContainer.addEventListener('mousedown', (e) => {
            if (e.target.closest('.map-controls') || e.target.closest('.store-info-overlay')) return;
            isDragging = true;
            startX = e.clientX - translateX;
            startY = e.clientY - translateY;
        });

        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            translateX = e.clientX - startX;
            translateY = e.clientY - startY;
            updateTransform();
        });

        window.addEventListener('mouseup', () => {
            isDragging = false;
        });

        // Touch support for panning
        mapContainer.addEventListener('touchstart', (e) => {
            if (e.target.closest('.map-controls') || e.target.closest('.store-info-overlay')) return;
            isDragging = true;
            const touch = e.touches[0];
            startX = touch.clientX - translateX;
            startY = touch.clientY - translateY;
        });

        window.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            const touch = e.touches[0];
            translateX = touch.clientX - startX;
            translateY = touch.clientY - startY;
            updateTransform();
        });

        window.addEventListener('touchend', () => {
            isDragging = false;
        });

        // Zoom Controls
        zoomInBtn.addEventListener('click', () => zoom(0.2));
        zoomOutBtn.addEventListener('click', () => zoom(-0.2));
        resetViewBtn.addEventListener('click', resetMapView);

        // SVG Element clicks
        svgElements.forEach(el => {
            el.addEventListener('click', (e) => {
                e.stopPropagation(); // prevent drag
                selectStore(el.dataset.id);
            });
        });
    }

    function zoom(delta) {
        scale = Math.max(0.5, Math.min(scale + delta, 3)); // limits 0.5 to 3
        updateTransform();
    }

    function resetMapView() {
        scale = 1;
        translateX = 0;
        translateY = 0;
        updateTransform();
    }

    function focusOnPoint(x, y) {
        scale = 1.3;
        // Basic centering logic based on container size
        const containerRect = mapContainer.getBoundingClientRect();
        translateX = (containerRect.width / 2) - (x * scale);
        translateY = (containerRect.height / 2) - (y * scale);
        updateTransform();
    }

    function updateTransform() {
        svgWrapper.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
    }

    // --- Event Listeners ---
    function attachEventListeners() {
        // Search
        searchInput.addEventListener('input', (e) => {
            searchQuery = e.target.value;
            renderStoreList();
        });

        // Categories
        categoryBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                // Update active class
                categoryBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                currentCategory = btn.dataset.category;
                renderStoreList();

                // If filtering by category, hide specific store info
                if (selectedStoreId) {
                    hideStoreInfo();
                }

                // Reset view to see whole map
                resetMapView();
            });
        });

        // Overlay Close
        closeOverlayBtn.addEventListener('click', hideStoreInfo);

        // Take Me There
        btnTakeMeThere.addEventListener('click', () => {
            if (selectedStoreId) {
                drawPathToStore(selectedStoreId);
                // Optional: overlay.classList.remove('show');
                btnTakeMeThere.innerHTML = '<i class="fas fa-check"></i> Navigation Started';
                btnTakeMeThere.style.background = 'var(--wood-primary)';
                setTimeout(() => {
                    btnTakeMeThere.innerHTML = '<i class="fas fa-route"></i> Take Me There';
                    btnTakeMeThere.style.background = 'var(--leaf-green)';
                    overlay.classList.remove('show');
                }, 2000);
            }
        });
    }
});
