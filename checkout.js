// checkout.js

// Wait for the DOM to fully load
document.addEventListener("DOMContentLoaded", function () {
  // --- Auth gate: do not render the checkout form (or allow any order
  // submission) until we've confirmed there's an active login session. ---
  const authStatusEl = document.getElementById("checkout-auth-status");
  const contentEl = document.getElementById("checkout-content");
  const placeOrderBtn = document.getElementById("placeOrderBtn");

  fetch("session_check.php", { credentials: "same-origin" })
    .then(response => response.json())
    .then(session => {
      if (!session || !session.loggedIn) {
        if (authStatusEl) {
          authStatusEl.textContent = "Please log in to continue to checkout. Redirecting...";
        }
        // Give the message a brief moment to show, then send the guest to
        // the home page (where the login/signup dropdown lives) instead of
        // letting them see or submit the order form.
        setTimeout(function () {
          window.location.href = "index.html";
        }, 800);
        return;
      }

      // Logged in: reveal the real checkout UI and enable ordering.
      if (authStatusEl) authStatusEl.style.display = "none";
      if (contentEl) contentEl.style.display = "";
      if (placeOrderBtn) placeOrderBtn.disabled = false;
      initCheckout();
    })
    .catch(function () {
      if (authStatusEl) {
        authStatusEl.textContent = "Could not verify your session. Please log in and try again.";
      }
      setTimeout(function () {
        window.location.href = "index.html";
      }, 1200);
    });

  // Everything that renders the cart and wires up the form only runs once
  // we know the user is actually logged in.
  function initCheckout() {
  // Get cart data from localStorage or use an empty array if not found
  const cartItems = JSON.parse(localStorage.getItem("cart")) || [];

  // DOM references
  const container = document.getElementById("checkout-items");
  const subtotalSpan = document.getElementById("checkout-subtotal");
  const taxSpan = document.getElementById("checkout-tax");
  const totalSpan = document.getElementById("checkout-total");
  const totalPriceSpan = document.getElementById("cartTotalPrice");
  const taxInfoSpan = document.getElementById("cartTaxInfo");

  // Safely update whichever summary elements exist on the page
  function setSummary(subtotal, tax, grandTotal) {
    if (subtotalSpan) subtotalSpan.textContent = subtotal;
    if (taxSpan) taxSpan.textContent = tax;
    if (totalSpan) totalSpan.textContent = grandTotal;
    if (totalPriceSpan) totalPriceSpan.textContent = grandTotal;
    if (taxInfoSpan) {
      taxInfoSpan.textContent = Number(tax) > 0 ? ` (Includes Rs ${tax} tax)` : "";
    }
  }

  // If cart is empty, show a message and zero out the summary (no throw)
  if (cartItems.length === 0) {
    if (container) container.innerHTML = "<p>Your cart is empty.</p>";
    setSummary("0", "0", "0");
  } else {
    // Initial render
    renderCartItems();
  }

  // Render all cart items
  function renderCartItems() {
    if (!container) return;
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

    setSummary(subtotal.toFixed(0), tax.toFixed(0), grandTotal.toFixed(0));

    // Save updated cart to localStorage
    localStorage.setItem("cart", JSON.stringify(cartItems));
  }

  // Add + and - button functionality
  function attachQuantityEventListeners() {
    document.querySelectorAll(".increase").forEach(button => {
      button.addEventListener("click", () => {
        const index = parseInt(button.getAttribute("data-index"));
        const item = cartItems[index];
        const currentQty = item.quantity || 1;
        // Don't let the stepper go above the product's known stock_qty.
        const maxQty = typeof item.stock_qty === "number" ? item.stock_qty : Infinity;
        if (currentQty >= maxQty) {
          alert(`Only ${maxQty} of "${item.name}" available in stock.`);
          return;
        }
        item.quantity = currentQty + 1;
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

  // Handle form submission - attach regardless of cart state at page load,
  // re-checking the cart at submit time so this listener is never skipped.
  const form = document.getElementById("checkout-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();

      const currentCart = JSON.parse(localStorage.getItem("cart")) || [];
      if (currentCart.length === 0) {
        alert("Your cart is empty.");
        window.location.href = "index.html";
        return;
      }

      const fullNameInput = document.getElementById("fullName");
      const addressInput = document.getElementById("address");
      const phoneInput = document.getElementById("phone");

      const orderPayload = {
        full_name: fullNameInput ? fullNameInput.value.trim() : "",
        address: addressInput ? addressInput.value.trim() : "",
        phone: phoneInput ? phoneInput.value.trim() : "",
        items: currentCart.map(item => ({
          product_id: item.id,
          name: item.name,
          price: item.price,
          qty: item.quantity || 1,
          size: item.size || null
        }))
      };

      const submitButton = form.querySelector("button[type='submit']");
      if (submitButton) submitButton.disabled = true;

      fetch("place_order.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(orderPayload)
      })
        .then(response => {
          if (response.status === 401 || response.status === 403) {
            // Session expired/was never there (e.g. logged out in another tab
            // between page load and submit) - don't pretend this was a normal
            // failure, send them to log in.
            alert("Your session has expired. Please log in again to place your order.");
            window.location.href = "index.html";
            return null;
          }
          return response.json();
        })
        .then(data => {
          if (!data) return; // already handled the 401/403 case above
          if (data.success) {
            alert("Order placed successfully!");
            localStorage.removeItem("cart"); // Clear cart
            window.location.href = "index.html"; // Redirect to home
          } else {
            alert("Could not place order: " + (data && data.message ? data.message : "Unknown error. Please try again."));
            if (submitButton) submitButton.disabled = false;
          }
        })
        .catch(() => {
          alert("Could not place order. Please check your connection and try again.");
          if (submitButton) submitButton.disabled = false;
        });
    });
  }
  } // end initCheckout
});
