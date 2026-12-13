// LOGIN FORM SUBMIT
document.getElementById("loginForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const formData = new FormData(this);

  fetch("login.php", {
    method: "POST",
    body: formData,
  })
    .then(res => res.text())
    .then(data => {
      const msgBox = document.getElementById("loginMessage");
      msgBox.textContent = data;

      if (data.toLowerCase().includes("login successful")) {
        msgBox.style.color = "green";
        setTimeout(() => location.reload(), 1000);
      } else {
        msgBox.style.color = "red";
      }
    });
});

// SIGNUP FORM SUBMIT
document.getElementById("signupForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const formData = new FormData(this);

  fetch("signup.php", {
    method: "POST",
    body: formData,
  })
    .then(res => res.text())
    .then(data => {
      const msgBox = document.getElementById("signupMessage");
      msgBox.textContent = data;

      if (data.toLowerCase().includes("signup successful")) {
        msgBox.style.color = "green";
        setTimeout(() => document.getElementById("showLogin").click(), 1000);
      } else {
        msgBox.style.color = "red";
      }
    });
});

// FORGOT PASSWORD FORM SUBMIT
document.getElementById("forgotForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const formData = new FormData(this);

  fetch("forgot_password.php", {
    method: "POST",
    body: formData,
  })
    .then(res => res.text())
    .then(data => {
      const msg = document.getElementById("forgotMessage");
      msg.textContent = data;
      msg.style.color = data.toLowerCase().includes("sent") ? "green" : "red";
    });
});

// SESSION CHECK ON PAGE LOAD
window.addEventListener("DOMContentLoaded", function () {
  fetch("session_check.php")
    .then(res => res.json())
    .then(data => {
      if (data.loggedIn) {
        // SEC-1: build the "Welcome" UI with safe DOM APIs (textContent)
        // instead of innerHTML, so a username can never execute as markup
        // even if a malicious value somehow already exists in the DB.
        const dropdownForm = document.getElementById("dropdownForm");
        dropdownForm.innerHTML = "";

        const wrapper = document.createElement("div");
        wrapper.className = "logged-in-info";

        const welcome = document.createElement("p");
        welcome.textContent = `Welcome, ${data.username}`;

        const logoutBtn = document.createElement("button");
        logoutBtn.type = "button";
        logoutBtn.textContent = "Logout";
        logoutBtn.addEventListener("click", logout);

        wrapper.appendChild(welcome);
        wrapper.appendChild(logoutBtn);
        dropdownForm.appendChild(wrapper);

        document.getElementById("userDropdownToggle").classList.add("logged-in");
      }
    });
});

// LOGOUT FUNCTION
function logout() {
  fetch("logout.php")
    .then(res => res.text()) // Get raw response
    .then(data => {
      console.log("Raw logout response:", data);
      try {
        const json = JSON.parse(data);
        console.log("Parsed JSON:", json);
        if (json.status === "logged_out") {
          location.reload();
        } else {
          console.error("Logout failed.");
        }
      } catch (e) {
        console.error("Could not parse logout response as JSON:", e);
      }
    });
}



// TOGGLE PASSWORD VISIBILITY
function togglePassword(inputId, toggleIcon) {
  const input = document.getElementById(inputId);
  const icon = toggleIcon.classList;
  const isHidden = input.type === "password";
  input.type = isHidden ? "text" : "password";
  icon.toggle("fa-eye");
  icon.toggle("fa-eye-slash");
}

// TOGGLE FORM VIEWS
function showForm(formIdToShow) {
  ["loginForm", "signupForm", "forgotForm"].forEach(id => {
    document.getElementById(id).style.display = id === formIdToShow ? "block" : "none";
  });
}

// FORM TOGGLE BUTTONS
document.getElementById("showSignup").addEventListener("click", e => {
  e.preventDefault();
  showForm("signupForm");
});

document.getElementById("showLogin").addEventListener("click", e => {
  e.preventDefault();
  showForm("loginForm");
});

document.getElementById("showForgot").addEventListener("click", e => {
  e.preventDefault();
  showForm("forgotForm");
});

document.getElementById("backToLogin").addEventListener("click", e => {
  e.preventDefault();
  showForm("loginForm");
});

// USER DROPDOWN TOGGLE
document.getElementById("userDropdownToggle").addEventListener("click", function () {
  const dropdown = document.getElementById("dropdownForm");
  dropdown.style.display = dropdown.style.display === "block" ? "none" : "block";
});

// HIDE DROPDOWN WHEN CLICKING OUTSIDE
window.addEventListener("click", function (e) {
  const dropdown = document.getElementById("dropdownForm");
  const toggle = document.getElementById("userDropdownToggle");
  if (!dropdown.contains(e.target) && !toggle.contains(e.target)) {
    dropdown.style.display = "none";
  }
});

//
// TOAST NOTIFICATION
function showToast(message, color = "#4caf50") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.style.backgroundColor = color;
  toast.style.display = "block";
  toast.style.opacity = "1";

  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => (toast.style.display = "none"), 300);
  }, 3000);
}

//searchbar
document.getElementById("searchForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const query = document.getElementById("searchInput").value.trim();

  if (query.length > 0) {
    // Redirect to a search result page with query as a parameter
    window.location.href = `search_results.html?query=${encodeURIComponent(query)}`;
  } else {
    showToast("Please enter a product name to search.", "#f44336");
  }
});
