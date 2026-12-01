
const API = "/api";

let allBooks = [];
let currentUser = null;
let currentScreen = "dashboard";

// API İSTEKLERİ

async function request(url, options = {}) {
    const response = await fetch(API + url, {
        ...options,
        credentials: "same-origin"
    });

    const data = await response.json();

    if (!response.ok) {
        if (response.status === 401 && url !== "/login") {
            showLogin();
        }

        throw new Error(data.message || "Bir hata oluştu.");
    }

    return data;
}

function showError(error) {
    console.error(error);
    alert(error.message);
}

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// ADMIN KONTROLÜ

function isAdmin() {
    return currentUser?.role === "admin";
}

function updatePermissions() {
    document.querySelectorAll(".admin-only")
        .forEach(element => {
            element.classList.toggle("hidden", !isAdmin());
        });

    document.querySelectorAll(".sidebar nav button")
        .forEach(button => {
            const action = button.getAttribute("onclick") || "";

            if (action.includes("showAddBook")) {
                button.classList.toggle("hidden", !isAdmin());
                button.style.display = isAdmin() ? "" : "none";
            }
        });
    document.querySelectorAll(".sidebar nav button")
        .forEach(button => {
            const action = button.getAttribute("onclick") || "";

            if (action.includes("showLoans")) {
                button.textContent = isAdmin()
                    ? "📚 Ödünç Kitaplar"
                    : "📚 Kitaplarım";
            }
        });
}

// GİRİŞ EKRANI

function showLogin() {
    currentUser = null;
    allBooks = [];

    document.getElementById("loginScreen")
        .classList.remove("hidden");

    document.querySelectorAll(".screen")
        .forEach(screen => screen.classList.add("hidden"));

    document.getElementById("loginForm").reset();
    document.getElementById("loginError").textContent = "";
}

function showApplication() {
    document.getElementById("accountName").textContent =
        currentUser.name;

    document.getElementById("accountRole").textContent =
        isAdmin() ? "Yönetici (Admin)" : "Normal Kullanıcı";

    updatePermissions();

    document.getElementById("loginScreen")
        .classList.add("hidden");
}

// GİRİŞ YAPMA

document.getElementById("loginForm")
    .addEventListener("submit", async function(event) {
        event.preventDefault();

        const username = document
            .getElementById("loginUsername").value.trim();

        const password = document
            .getElementById("loginPassword").value;

        const errorBox = document.getElementById("loginError");

        errorBox.textContent = "";

        try {
            const result = await request("/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    username,
                    password
                })
            });

            currentUser = result.user;

            this.reset();

            showApplication();

            history.replaceState(
                { internal: false },
                "",
                "#dashboard"
            );

            await showDashboard(false);

        } catch (error) {
            errorBox.textContent = error.message;
        }
    });

// ÇIKIŞ YAPMA

async function logout() {
    try {
        await request("/logout", {
            method: "POST"
        });

        showLogin();

        history.replaceState(
            { internal: false },
            "",
            "#login"
        );

    } catch (error) {
        showError(error);
    }
}

// EKRAN GEÇİŞLERİ

function showScreen(screenId, id = null, saveHistory = true) {
    if (!currentUser) {
        showLogin();
        return;
    }

    document.querySelectorAll(".screen")
        .forEach(screen => screen.classList.add("hidden"));

    document.getElementById(screenId)
        .classList.remove("hidden");

    currentScreen = screenId;

    const menu = {
        dashboard: 0,
        books: 1,
        detail: 1,
        edit: 1,
        add: 2,
        loans: 3
    };

    document.querySelectorAll(".sidebar nav button")
        .forEach((button, index) => {
            button.classList.toggle(
                "active",
                index === menu[screenId]
            );
        });

    const url = "#" + screenId + (id ? "/" + id : "");

    if (saveHistory && location.hash !== url) {
        history.pushState(
            {
                screen: screenId,
                id: id,
                internal: true
            },
            "",
            url
        );
    }

    updatePermissions();

    window.scrollTo(0, 0);
}

function goBack() {
    if (history.state?.internal) {
        history.back();
    } else {
        showDashboard();
    }
}

// KİTAP DURUM ETİKETİ

function statusLabel(status) {
    if (status === "available") {
        return '<span class="status available">Mevcut</span>';
    }

    return '<span class="status borrowed">Ödünç Verildi</span>';
}

// 1. ANA SAYFA

async function showDashboard(saveHistory = true) {
    if (!currentUser) return;

    showScreen("dashboard", null, saveHistory);

    try {
        const [stats, books] = await Promise.all([
            request("/statistics"),
            request("/books")
        ]);

        document.getElementById("totalBooks").textContent =
            stats.total;

        document.getElementById("availableBooks").textContent =
            stats.available;

        document.getElementById("borrowedBooks").textContent =
            stats.borrowed;

        document.getElementById("recentBooks").innerHTML =
            books.length ? books.map(book => `
                <div class="book-row">

                    <div>
                        <strong>${escapeHTML(book.title)}</strong>
                        <p>${escapeHTML(book.author)}</p>
                    </div>

                    ${statusLabel(book.status)}

                    <button class="secondary"
                        onclick="showDetail(${book.id})">
                        İncele
                    </button>

                </div>
            `).join("") :
            '<p>Henüz kitap bulunmuyor.</p>';

    } catch (error) {
        showError(error);
    }
}

// KİTAP KARTI

function bookCard(book, isLoan = false) {
    return `
        <div class="book-card">

            <div class="book-icon">📚</div>

            <h3>${escapeHTML(book.title)}</h3>

            <p>Yazar: ${escapeHTML(book.author)}</p>
            <p>Kategori: ${escapeHTML(book.category)}</p>
            <p>Yayın yılı: ${escapeHTML(book.year)}</p>
            <p>Sayfa: ${escapeHTML(book.pages)}</p>

            ${statusLabel(book.status)}

            <div class="button-group">

                <button class="primary"
                    onclick="showDetail(${book.id})">
                    Detay
                </button>

                ${isLoan ? `
                    <button class="success"
                        onclick="changeStatus(
                            ${book.id}, 'available', true
                        )">
                        İade Et
                    </button>
                ` : ""}

            </div>

        </div>
    `;
}

// 2. TÜM KİTAPLAR

async function showBooks(saveHistory = true) {
    if (!currentUser) return;

    showScreen("books", null, saveHistory);

    try {
        allBooks = await request("/books");

        document.getElementById("searchInput").value = "";

        renderBooks(allBooks);

    } catch (error) {
        showError(error);
    }
}

function renderBooks(books) {
    document.getElementById("bookList").innerHTML =
        books.length
            ? books.map(book => bookCard(book)).join("")
            : '<p>Kitap bulunamadı.</p>';
}

function filterBooks() {
    const search = document.getElementById("searchInput")
        .value.toLocaleLowerCase("tr-TR").trim();

    const filtered = allBooks.filter(book =>
        book.title.toLocaleLowerCase("tr-TR").includes(search) ||
        book.author.toLocaleLowerCase("tr-TR").includes(search) ||
        book.category.toLocaleLowerCase("tr-TR").includes(search)
    );

    renderBooks(filtered);
}

// 3. KİTAP DETAYI


async function showDetail(id, saveHistory = true) {
    if (!currentUser) return;

    try {
        const book = await request("/books/" + id);

        showScreen("detail", id, saveHistory);

        document.getElementById("bookDetail").innerHTML = `

            <div class="book-icon">📖</div>

            <h2>${escapeHTML(book.title)}</h2>

            <p>
                <strong>Yazar:</strong>
                ${escapeHTML(book.author)}
            </p>

            <p>
                <strong>Kategori:</strong>
                ${escapeHTML(book.category)}
            </p>

            <p>
                <strong>Yayın Yılı:</strong>
                ${book.year}
            </p>

            <p>
                <strong>Sayfa Sayısı:</strong>
                ${book.pages}
            </p>

            <p>
                <strong>Açıklama:</strong>
                ${escapeHTML(book.description)}
            </p>

            ${statusLabel(book.status)}

            ${loanInformation(book)}

            ${book.status === "borrowed" && !book.canReturn
                ? `
                    <div class="unavailable-message">
                        Bu kitap başka bir kullanıcı tarafından
                        ödünç alınmıştır.
                    </div>
                ` : ""}

            <div class="button-group">

                ${book.status === "available" ? `

                    <button class="primary"
                        onclick="changeStatus(
                            ${book.id}, 'borrowed'
                        )">
                        Ödünç Al
                    </button>

                ` : ""}

                ${book.canReturn ? `

                    <button class="success"
                        onclick="changeStatus(
                            ${book.id}, 'available'
                        )">
                        İade Et
                    </button>

                ` : ""}

                ${isAdmin() ? `

                    <button class="secondary"
                        onclick="showEdit(${book.id})">
                        Düzenle
                    </button>

                    ${book.status === "available" ? `
                        <button class="danger"
                            onclick="deleteBook(${book.id})">
                            Sil
                        </button>
                    ` : ""}

                ` : ""}

                <button class="secondary"
                    onclick="goBack()">
                    ← Geri Dön
                </button>

            </div>
        `;

    } catch (error) {
        showError(error);
    }
}


// FORM VERİLERİ

function getFormData(form) {
    const data = new FormData(form);

    return {
        title: String(data.get("title") || "").trim(),
        author: String(data.get("author") || "").trim(),
        category: String(data.get("category") || "").trim(),
        year: Number(data.get("year")),
        pages: Number(data.get("pages")),
        description: String(data.get("description") || "").trim()
    };
}

// 4. KİTAP EKLEME - SADECE ADMIN

function showAddBook(saveHistory = true) {
    if (!isAdmin()) {
        alert("Bu işlem için admin yetkisi gereklidir.");
        return;
    }

    document.getElementById("addForm").reset();

    showScreen("add", null, saveHistory);
}

document.getElementById("addForm")
    .addEventListener("submit", async function(event) {

        event.preventDefault();

        if (!isAdmin()) return;

        try {
            const book = getFormData(this);

            await request("/books", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(book)
            });

            alert("Kitap başarıyla eklendi!");

            this.reset();

            showBooks();

        } catch (error) {
            showError(error);
        }
    });

// 5. KİTAP DÜZENLEME - SADECE ADMIN

async function showEdit(id, saveHistory = true) {
    if (!isAdmin()) {
        alert("Bu işlem için admin yetkisi gereklidir.");
        return;
    }

    try {
        const book = await request("/books/" + id);

        const form = document.getElementById("editForm");

        form.elements["id"].value = book.id;
        form.elements["title"].value = book.title;
        form.elements["author"].value = book.author;
        form.elements["category"].value = book.category;
        form.elements["year"].value = book.year;
        form.elements["pages"].value = book.pages;
        form.elements["description"].value = book.description;

        showScreen("edit", id, saveHistory);

    } catch (error) {
        showError(error);
    }
}

document.getElementById("editForm")
    .addEventListener("submit", async function(event) {

        event.preventDefault();

        if (!isAdmin()) return;

        try {
            const id = this.elements["id"].value;
            const book = getFormData(this);

            await request("/books/" + id, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(book)
            });

            alert("Kitap başarıyla güncellendi!");

            history.replaceState(
                { internal: true },
                "",
                "#detail/" + id
            );

            showDetail(id, false);

        } catch (error) {
            showError(error);
        }
    });

// KİTAP SİLME - SADECE ADMIN

async function deleteBook(id) {
    if (!isAdmin()) {
        alert("Bu işlem için admin yetkisi gereklidir.");
        return;
    }

    if (!confirm("Bu kitabı silmek istediğinize emin misiniz?")) {
        return;
    }

    try {
        const result = await request("/books/" + id, {
            method: "DELETE"
        });

        alert(result.message);

        history.replaceState(
            { internal: true },
            "",
            "#books"
        );

        showBooks(false);

    } catch (error) {
        showError(error);
    }
}

// 6. ÖDÜNÇ KİTAPLAR


async function showLoans(saveHistory = true) {
    if (!currentUser) return;

    showScreen("loans", null, saveHistory);

    document.getElementById("loansTitle").textContent =
        isAdmin() ? "Tüm Ödünç Kitaplar" : "Kitaplarım";

    document.getElementById("loansSubtitle").textContent =
        isAdmin()
            ? "Kullanıcıların ödünç aldığı kitapları takip edin."
            : "Ödünç aldığınız kitapları ve iade tarihlerini takip edin.";

    try {
        const [books, history] = await Promise.all([
            request("/loans"),
            request("/loans/history")
        ]);

        document.getElementById("loanList").innerHTML =
            books.length ? books.map(book => `

                <div class="book-card">

                    <div class="book-icon">📚</div>

                    <h3>${escapeHTML(book.title)}</h3>

                    <p>${escapeHTML(book.author)}</p>

                    ${statusLabel(book.status)}

                    ${loanInformation(book)}

                    <div class="button-group">

                        <button class="secondary"
                            onclick="showDetail(${book.id})">
                            İncele
                        </button>

                        <button class="success"
                            onclick="changeStatus(
                                ${book.id}, 'available', true
                            )">
                            İade Et
                        </button>

                    </div>

                </div>

            `).join("") :
            "<p>Aktif ödünç kitap bulunmuyor.</p>";

        document.getElementById("loanHistory").innerHTML =
            history.length ? `

                <div class="history-table-wrapper">

                    <table class="history-table">

                        <thead>
                            <tr>
                                <th>Kitap</th>

                                ${isAdmin()
                                    ? "<th>Kullanıcı</th>" : ""}

                                <th>Alınma Tarihi</th>
                                <th>Son İade Tarihi</th>
                                <th>İade Tarihi</th>
                                <th>Durum</th>
                            </tr>
                        </thead>

                        <tbody>

                            ${history.map(loan => `
                                <tr>

                                    <td>
                                        ${escapeHTML(loan.bookTitle)}
                                    </td>

                                    ${isAdmin() ? `
                                        <td>
                                            ${escapeHTML(loan.username)}
                                        </td>
                                    ` : ""}

                                    <td>
                                        ${formatLoanDate(loan.borrowDate)}
                                    </td>

                                    <td>
                                        ${formatLoanDate(loan.dueDate)}
                                    </td>

                                    <td>
                                        ${formatLoanDate(loan.returnDate)}
                                    </td>

                                    <td>
                                        ${loan.status === "returned"
                                            ? '<span class="returned-badge">İade Edildi</span>'
                                            : '<span class="borrowed-badge">Ödünç Alındı</span>'}
                                    </td>

                                </tr>
                            `).join("")}

                        </tbody>

                    </table>

                </div>

            ` : "<p>Henüz işlem geçmişi bulunmuyor.</p>";

    } catch (error) {
        showError(error);
    }
}


// ÖDÜNÇ ALMA VE İADE ETME

async function changeStatus(id, status, fromLoans = false) {
    if (!currentUser) return;

    try {
        const result = await request(
            "/books/" + id + "/status",
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ status })
            }
        );

        alert(result.message);

        if (fromLoans) {
            showLoans(false);
        } else {
            showDetail(id, false);
        }

    } catch (error) {
        showError(error);
    }
}

// TARAYICI GEÇMİŞİ

async function loadPageFromURL() {
    if (!currentUser) {
        showLogin();
        return;
    }

    const [screen, id] =
        location.hash.slice(1).split("/");

    if (
        (screen === "add" || screen === "edit") &&
        !isAdmin()
    ) {
        history.replaceState(
            { internal: false },
            "",
            "#dashboard"
        );

        await showDashboard(false);
        return;
    }

    switch (screen) {
        case "books":
            await showBooks(false);
            break;

        case "detail":
            await showDetail(Number(id), false);
            break;

        case "add":
            showAddBook(false);
            break;

        case "edit":
            await showEdit(Number(id), false);
            break;

        case "loans":
            await showLoans(false);
            break;

        default:
            await showDashboard(false);
            break;
    }
}

window.addEventListener("popstate", loadPageFromURL);

// UYGULAMA BAŞLANGICI

async function initialize() {
    try {
        currentUser = await request("/me");

        showApplication();

        if (!location.hash || location.hash === "#login") {
            history.replaceState(
                { internal: false },
                "",
                "#dashboard"
            );
        }

        await loadPageFromURL();

    } catch (error) {
        showLogin();
    }
}

function formatLoanDate(date) {
    if (!date) return "-";

    const [year, month, day] = date.split("-");

    return `${day}.${month}.${year}`;
}

function remainingDays(dueDate) {
    const today = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Europe/Istanbul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());

    return Math.round(
        (Date.parse(dueDate) - Date.parse(today)) /
        (1000 * 60 * 60 * 24)
    );
}

function loanInformation(book) {
    if (!book.loan) return "";

    const loan = book.loan;
    const days = remainingDays(loan.dueDate);

    return `
        <div class="loan-info">

            ${isAdmin() ? `
                <p>
                    <strong>Ödünç Alan:</strong>
                    ${escapeHTML(loan.username)}
                </p>
            ` : ""}

            <p>
                <strong>Ödünç Alma Tarihi:</strong>
                ${formatLoanDate(loan.borrowDate)}
            </p>

            <p>
                <strong>Son İade Tarihi:</strong>
                ${formatLoanDate(loan.dueDate)}
            </p>

            <div class="loan-countdown
                ${days < 0 ? "loan-overdue" : ""}">

                ${days < 0
                    ? Math.abs(days) + " gün gecikmiş!"
                    : days === 0
                    ? "Bugün iade edilmeli!"
                    : "İade için " + days + " gün kaldı."}

            </div>

        </div>
    `;
}

initialize();
