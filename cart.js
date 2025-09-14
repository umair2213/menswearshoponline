let cart = [
  { id: '123', name: 'Product Name', image: 'product-image.jpg', quantity: 1, price: 200 },
  // More items
];

// Increase quantity for item with specific id
function increaseQuantity(productId) {
  const item = cart.find(product => product.id === productId);
  if (item) {
    item.quantity += 1;
    saveCartToLocalStorage();
    updateCartUI();
  }
}

// Decrease quantity
function decreaseQuantity(productId) {
  const item = cart.find(product => product.id === productId);
  if (item && item.quantity > 1) {
    item.quantity -= 1;
  } else {
    // Optionally remove item if quantity goes below 1
    removeProductFromCart(productId);
    return;
  }
  saveCartToLocalStorage();
  updateCartUI();
}

// Remove item completely from cart
function removeProductFromCart(productId) {
  cart = cart.filter(product => product.id !== productId);
  saveCartToLocalStorage();
  updateCartUI();
}

// Event Delegation for Buttons in Cart UI
document.querySelector('.cart-items').addEventListener('click', function(event) {
  const target = event.target;
  // Find the cart item container
  const cartItemElement = target.closest('.cart-item');
  if (!cartItemElement) return; // If click outside cart-item, ignore

  const productId = cartItemElement.getAttribute('data-id');

  if (target.classList.contains('increase-btn')) {
    increaseQuantity(productId);
  } else if (target.classList.contains('decrease-btn')) {
    decreaseQuantity(productId);
  } else if (target.classList.contains('remove-btn')) {
    removeProductFromCart(productId);
  }
});

//d. Function to Update Cart UI
function updateCartUI() {
  const cartItemsContainer = document.querySelector('.cart-items');
  cartItemsContainer.innerHTML = ''; // Clear existing

  cart.forEach(item => {
    const div = document.createElement('div');
    div.classList.add('cart-item');
    div.setAttribute('data-id', item.id);
    div.innerHTML = `
      <img src="${item.image}" alt="${item.name}">
      <div class="cart-item-info">
        <p class="product-name">${item.name}</p>
        <p>Quantity: <span class="quantity">${item.quantity}</span></p>
        <button class="increase-btn">+</button>
        <button class="decrease-btn">-</button>
        <button class="remove-btn">Remove</button>
      </div>
    `;
    cartItemsContainer.appendChild(div);
  });

  updateCartTotal();
}

// Save Cart in LocalStorage (Optional but recommended)
function saveCartToLocalStorage() {
  localStorage.setItem('cart', JSON.stringify(cart));
}

function loadCartFromLocalStorage() {
  const storedCart = localStorage.getItem('cart');
  if (storedCart) {
    cart = JSON.parse(storedCart);
  }
}

// Update Cart Total (Example)
function updateCartTotal() {
  const totalPrice = cart.reduce((total, item) => total + item.price * item.quantity, 0);
  document.querySelector('.cart-total').textContent = `Total: $${totalPrice.toFixed(2)}`;
}
