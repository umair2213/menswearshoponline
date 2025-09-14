// checkout.js

// Wait for the DOM to fully load
document.addEventListener("DOMContentLoaded", function () {
  // Get cart data from localStorage or use an empty array if not found
  const cartItems = JSON.parse(localStorage.getItem("cart")) || [];

  // DOM references
  // const container = document.getElementById("checkout-items");
  // const subtotalSpan = document.getElementById("checkout-subtotal");
  // const taxSpan = document.getElementById("checkout-tax");
  // const totalSpan = document.getElementById("checkout-total");

    const container = document.getElementById("checkout-items");
  const totalPriceSpan = document.getElementById("cartTotalPrice");

  // If cart is empty, show a message and exit
  if (cartItems.length === 0) {
    container.innerHTML = "<p>Your cart is empty.</p>";
    subtotalSpan.textContent = "0";
    taxSpan.textContent = "0";
    totalSpan.textContent = "0";
    return;
  }

  // Render all cart items
  function renderCartItems() {
    container.innerHTML = ""; // Clear existing content

    cartItems.forEach((item, index) => {
      const div = document.createElement("div");
      div.className = "checkout-item";

      div.innerHTML = `
        <img src="${item.image}" alt="${item.name}" width="80" height="80" />
        <div>
          <p><strong>${item.name}</strong></p>
          ${item.size ? `<p>Size: ${item.size}</p>` : ""}
          <p>Price: Rs ${item.price}</p>
          <div class="quantity-controls">
            <button class="decrease" data-index="${index}">-</button>
            <span class="quantity">${item.quantity || 1}</span>
            <button class="increase" data-index="${index}">+</button>
          </div>
          <p>Subtotal: Rs <span class="subtotal">${item.price * (item.quantity || 1)}</span></p>
        </div>
        <hr />
      `;
      container.appendChild(div);
    });

    attachQuantityEventListeners();
    updateTotals();
  }

  // Update subtotal, tax, and total
  function updateTotals() {
    let subtotal = 0;
    cartItems.forEach(item => {
      const quantity = item.quantity || 1;
      subtotal += item.price * quantity;
    });

    const tax = subtotal * 0.15; // 15% tax
    const grandTotal = subtotal + tax;

    // subtotalSpan.textContent = subtotal.toFixed(0);
    // taxSpan.textContent = tax.toFixed(0);
    // totalSpan.textContent = grandTotal.toFixed(0);
        const totalPriceSpan = document.getElementById("cartTotalPrice");
        const taxInfoSpan = document.getElementById("cartTaxInfo");
    if (totalPriceSpan) {
      totalPriceSpan.textContent = grandTotal.toFixed(0);
    }
    if (taxInfoSpan) {
      taxInfoSpan.textContent = ` (Includes Rs ${tax.toFixed(0)} tax)`;
    }

    // Save updated cart to localStorage
    localStorage.setItem("cart", JSON.stringify(cartItems));
  }

  // Add + and - button functionality
  function attachQuantityEventListeners() {
    document.querySelectorAll(".increase").forEach(button => {
      button.addEventListener("click", () => {
        const index = parseInt(button.getAttribute("data-index"));
        cartItems[index].quantity = (cartItems[index].quantity || 1) + 1;
        renderCartItems();
      });
    });

    document.querySelectorAll(".decrease").forEach(button => {
      button.addEventListener("click", () => {
        const index = parseInt(button.getAttribute("data-index"));
        if (cartItems[index].quantity > 1) {
          cartItems[index].quantity -= 1;
          renderCartItems();
        }
      });
    });
  }

  // Handle form submission
  const form = document.getElementById("checkout-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      alert("Order placed successfully!");
      localStorage.removeItem("cart"); // Clear cart
      window.location.href = "index.html"; // Redirect to home
    });
  }

  // Initial render
  renderCartItems();
});
