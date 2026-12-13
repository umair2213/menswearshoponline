// Unified product data (merged all products)
// stock_qty mirrors the seed data in schema.sql's `products` table so the UI
// and the DB agree on what's actually available.
const products = [
    { id: 1, name: "Formal White Shirt", price: 1200, image: "products/shirts/s1.jpg", category: "shirts", description: "Formal white shirt for office and events.", sizes: ["S", "M", "L"], stock_qty: 25 },
    { id: 2, name: "Black Casual Shirt", price: 1000, image: "products/shirts/s2.jpg", category: "shirts", description: "Black casual shirt, perfect for outings.", sizes: ["S", "M", "L", "XL"], stock_qty: 30 },
    { id: 3, name: "Printed Shirt", price: 950, image: "products/shirts/s3.jpg", category: "shirts", description: "Stylish printed shirt with soft fabric.", sizes: ["S", "M", "L"], stock_qty: 20 },
    { id: 4, name: "Blue Denim Jeans", price: 1500, image: "products/pants/p1.jpg", category: "pants", description: "Comfortable blue denim jeans.", sizes: ["M", "L", "XL"], stock_qty: 15 },
    { id: 5, name: "Slim Fit Trousers", price: 1400, image: "products/pants/p2.jpg", category: "pants", description: "Slim fit trousers, formal and casual.", sizes: ["M", "L"], stock_qty: 18 },
    { id: 6, name: "Cotton Pants", price: 1250, image: "products/pants/p3.jpg", category: "pants", description: "Soft cotton pants for everyday wear.", sizes: ["S", "M", "L"], stock_qty: 22 },
    { id: 7, name: "Formal Suit Grey", price: 4200, image: "products/suits/st1.jpg", category: "suits", description: "Elegant grey formal suit.", sizes: ["M", "L", "XL"], stock_qty: 8 },
    { id: 8, name: "Classic Black Suit", price: 4800, image: "products/suits/st2.jpg", category: "suits", description: "Classic black suit for special occasions.", sizes: ["M", "L"], stock_qty: 6 },
    { id: 9, name: "Navy Blue Suit", price: 4500, image: "products/suits/st3.jpg", category: "suits", description: "Navy blue suit with a modern cut.", sizes: ["S", "M", "L"], stock_qty: 10 },
    { id: 10, name: "Leather Belt", price: 700, image: "products/accessories/a1.jpg", category: "accessories", description: "Genuine leather belt.", sizes: [], stock_qty: 50 },
    { id: 11, name: "Men's Watch", price: 2000, image: "products/accessories/a2.jpg", category: "accessories", description: "Elegant men's wristwatch.", sizes: [], stock_qty: 12 },
    { id: 12, name: "Stylish Cap", price: 500, image: "products/accessories/a3.jpg", category: "accessories", description: "Casual stylish cap.", sizes: [], stock_qty: 40 },
];

// Utility: Get query param
function getQueryParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
}

// Create a product card
function createProductCard(product) {
    const div = document.createElement("div");
    div.classList.add("product-card");
    div.innerHTML = `
        <div class="product-image">
            <img src="${product.image}" alt="${product.name}" />
            <div class="overlay">
                <span class="price">Rs ${product.price}</span>
            </div>
        </div>
        <p class="product-name">${product.name}</p>
    `;
    div.onclick = () => {
        window.location.href = `product_detail.html?id=${product.id}`;
    };
    return div;
}

// Homepage: Load limited products by category
function loadHomepageProducts() {
    const categories = ["shirts", "pants", "suits", "accessories"];
    categories.forEach(category => {
        const section = document.querySelector(`#${category}-section .product-container`);
        if (section) {
            const filtered = products.filter(p => p.category === category).slice(0, 3);
            filtered.forEach(product => {
                const card = createProductCard(product);
                section.appendChild(card);
            });
        }
    });
}

// Product Detail Page
function loadProductDetails() {
    const productId = parseInt(getQueryParam('id'), 10);
    const product = products.find(p => p.id === productId);
    if (!product) {
        document.querySelector('.product-info').innerHTML = '<p>Product not found!</p>';
        return;
    }

    document.querySelector('.product-image img').src = product.image;
    document.querySelector('.product-image img').alt = product.name;
    document.querySelector('.product-name').textContent = product.name;
    document.querySelector('.product-description').innerHTML = product.description;
    document.querySelector('.product-price').textContent = `Rs ${product.price}`;

    const sizeButtonsContainer = document.querySelector('.size-buttons');
    const sizeSelectionWrapper = document.querySelector('.size-selection');
    const addToCartBtn = document.getElementById("addToCartBtn");

    if (product.sizes.length === 0) {
        sizeSelectionWrapper.style.display = "none";
        addToCartBtn.disabled = false;
    } else {
        sizeSelectionWrapper.style.display = "block";
        addToCartBtn.disabled = true;
        sizeButtonsContainer.innerHTML = '';
        product.sizes.forEach(size => {
            const btn = document.createElement('button');
            btn.classList.add('size-btn');
            btn.textContent = size;
            btn.onclick = () => {
                document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                addToCartBtn.disabled = false;
            };
            sizeButtonsContainer.appendChild(btn);
        });
    }

    addToCartBtn.addEventListener("click", () => {
        const selectedBtn = document.querySelector(".size-btn.selected");
        const selectedSize = selectedBtn ? selectedBtn.textContent : null;

        if (product.sizes.length > 0 && !selectedSize) {
            alert("Please select a size before adding to cart.");
            return;
        }

        if (addToCart(product, selectedSize)) {
            alert("Product added to cart!");
        }
    });

    const similarContainer = document.querySelector('.similar-products .product-container');
    if (similarContainer) {
        similarContainer.innerHTML = '';
        const allCategories = ["shirts", "pants", "suits", "accessories"];
        const otherCategories = allCategories.filter(cat => cat !== product.category);
        const similarProducts = [];

        otherCategories.forEach(cat => {
            const options = products.filter(p => p.category === cat && p.id !== productId);
            if (options.length > 0) {
                const randomProduct = options[Math.floor(Math.random() * options.length)];
                similarProducts.push(randomProduct);
            }
        });

        similarProducts.forEach(sp => {
            const div = document.createElement('div');
            div.className = 'product-item';
            div.innerHTML = `
                <a href="product_detail.html?id=${sp.id}" class="similar-card">
                    <div class="similar-image-wrapper">
                        <img src="${sp.image}" alt="${sp.name}">
                    </div>
                    <div class="similar-info">
                        <p class="product-name">${sp.name}</p>
                        <p class="product-price">Rs ${sp.price}</p>
                    </div>
                </a>
            `;
            similarContainer.appendChild(div);
        });
    }
}

// All Products Page
function loadAllProducts(categoryFilter = null) {
    const container = document.querySelector('#category-products .product-container');
    if (!container) return;

    container.innerHTML = '';
    const filteredProducts = categoryFilter ? products.filter(p => p.category === categoryFilter) : products;

    filteredProducts.forEach(product => {
        const card = createProductCard(product);
        container.appendChild(card);
    });
}

// Category button click handler
function filterCategory(category) {
    history.replaceState(null, "", `?category=${category}`);
    loadAllProducts(category);
}

// DOM Ready
document.addEventListener("DOMContentLoaded", () => {
    if (document.querySelector('.product-detail')) {
        loadProductDetails();
    } else if (document.querySelector('#category-products')) {
        const initialCategory = getQueryParam('category');
        loadAllProducts(initialCategory);
        window.filterCategory = filterCategory;
    } else if (document.querySelector('.product-category')) {
        if (window.location.pathname.includes('all_product_categories.html')) {
            filterCategory('shirts');
        } else {
            loadHomepageProducts();
        }
    }

    // Toggle cart dropdown
    const cartToggle = document.getElementById("cartToggle");
    const cartDropdown = document.getElementById("cartDropdown");

    if (cartToggle && cartDropdown) {
        cartToggle.addEventListener("click", () => {
            const isVisible = cartDropdown.style.display === "block";
            cartDropdown.style.display = isVisible ? "none" : "block";
        });
    }

    updateCartDropdown();
});

// Add to Cart
function addToCart(product, selectedSize = null) {
    const cart = JSON.parse(localStorage.getItem("cart")) || [];

    const existingIndex = cart.findIndex(
        item => item.id === product.id && item.size === selectedSize
    );

    const maxQty = typeof product.stock_qty === "number" ? product.stock_qty : Infinity;

    if (existingIndex !== -1) {
        if (cart[existingIndex].quantity >= maxQty) {
            alert(`Only ${maxQty} of "${product.name}" available in stock.`);
            return false;
        }
        cart[existingIndex].quantity += 1;
    } else {
        if (maxQty <= 0) {
            alert(`"${product.name}" is out of stock.`);
            return false;
        }
        cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            image: product.image,
            size: selectedSize,
            quantity: 1,
            stock_qty: product.stock_qty
        });
    }

    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartDropdown();
    return true;
}

// Remove from Cart
function removeFromCart(index) {
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    cart.splice(index, 1);
    localStorage.setItem("cart", JSON.stringify(cart));
    updateCartDropdown();
}

// Update Cart Dropdown
function updateCartDropdown() {
    const cart = JSON.parse(localStorage.getItem("cart")) || [];
    const cartItemsContainer = document.getElementById("cartItemsContainer");
    const cartTotalPrice = document.getElementById("cartTotalPrice");

    if (!cartItemsContainer || !cartTotalPrice) return;

    cartItemsContainer.innerHTML = "";

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = "<p style='text-align:center;'>Cart is empty</p>";
        cartTotalPrice.textContent = "Rs 0";
        return;
    }

    let total = 0;

    cart.forEach((item, index) => {
        const div = document.createElement("div");
        div.classList.add("cart-item");
        div.innerHTML = `
            <img src="${item.image}" alt="${item.name}">
            <div class="cart-item-info">
                <p>${item.name} ${item.size ? "(" + item.size + ")" : ""}</p>
                <p>Rs ${item.price} x ${item.quantity}</p>
            </div>
            <span class="cart-item-remove" onclick="removeFromCart(${index})">&times;</span>
        `;
        cartItemsContainer.appendChild(div);
        total += item.price * item.quantity;
    });

    cartTotalPrice.textContent = `Rs ${total}`;
}

// Sort by Price
function sortProducts() {
    const sortOrder = document.getElementById('priceSort').value;
    const productContainer = document.querySelector('.product-container');
    const products = Array.from(productContainer.getElementsByClassName('product-card'));

    products.sort((a, b) => {
        const priceA = parseInt(a.querySelector('.price').textContent.replace('Rs ', '').replace(',', ''));
        const priceB = parseInt(b.querySelector('.price').textContent.replace('Rs ', '').replace(',', ''));
        return sortOrder === 'asc' ? priceA - priceB : priceB - priceA;
    });

    productContainer.innerHTML = '';
    products.forEach(product => productContainer.appendChild(product));
}
