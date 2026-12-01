
const express = require("express");
const fs = require("fs");
const path = require("path");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const app = express();
const PORT = 3000;

const BOOKS_FILE = path.join(__dirname, "books.json");
const USERS_FILE = path.join(__dirname, "users.json");
const LOANS_FILE = path.join(__dirname, "loans.json");

app.use(express.json());

app.use(session({
    secret: process.env.SESSION_SECRET ||
        crypto.randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
}));

app.use(express.static(path.join(__dirname, "public")));

// JSON DOSYA İŞLEMLERİ

function readBooks() {
    return JSON.parse(
        fs.readFileSync(BOOKS_FILE, "utf8")
    );
}

function readUsers() {
    return JSON.parse(
        fs.readFileSync(USERS_FILE, "utf8")
    );
}

function readLoans() {
    return JSON.parse(
        fs.readFileSync(LOANS_FILE, "utf8")
    );
}

function saveBooks(books) {
    fs.writeFileSync(
        BOOKS_FILE,
        JSON.stringify(books, null, 2),
        "utf8"
    );
}

function saveLoans(loans) {
    fs.writeFileSync(
        LOANS_FILE,
        JSON.stringify(loans, null, 2),
        "utf8"
    );
}

// TARİH OLUŞTURMA

function formatDate(date) {
    return new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Europe/Istanbul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(date);
}

function today() {
    return formatDate(new Date());
}

function getDueDate() {
    const date = new Date();

    date.setDate(date.getDate() + 15);

    return formatDate(date);
}

// KİTAP DURUMLARINI ÖDÜNÇ KAYITLARIYLA EŞLEŞTİRME

function synchronizeBooks() {
    const books = readBooks();
    const loans = readLoans();

    books.forEach(book => {
        const activeLoan = loans.find(
            loan =>
                loan.bookId === book.id &&
                loan.status === "borrowed"
        );

        book.status = activeLoan
            ? "borrowed"
            : "available";
    });

    saveBooks(books);
}

// OTURUM KONTROLÜ

function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            message: "Lütfen giriş yapınız."
        });
    }

    next();
}

// ADMIN YETKİ KONTROLÜ

function requireAdmin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            message: "Lütfen giriş yapınız."
        });
    }

    if (req.session.user.role !== "admin") {
        return res.status(403).json({
            message: "Bu işlem için admin yetkisi gereklidir."
        });
    }

    next();
}

// KİTAP BİLGİLERİNİ DOĞRULAMA

function validBook(book) {
    return (
        typeof book.title === "string" &&
        book.title.trim() !== "" &&
        typeof book.author === "string" &&
        book.author.trim() !== "" &&
        typeof book.category === "string" &&
        book.category.trim() !== "" &&
        Number.isInteger(book.year) &&
        book.year > 0 &&
        Number.isInteger(book.pages) &&
        book.pages > 0 &&
        typeof book.description === "string"
    );
}

// KİTABA ÖDÜNÇ BİLGİSİ EKLEME

function bookWithLoan(book, loans, user) {
    const loan = loans.find(
        l =>
            l.bookId === book.id &&
            l.status === "borrowed"
    );

    const isMine = loan
        ? loan.userId === user.id
        : false;

    const canSeeLoan = loan &&
        (isMine || user.role === "admin");

    return {
        ...book,
        isMine: isMine,
        canReturn: Boolean(
            loan && (isMine || user.role === "admin")
        ),
        loan: canSeeLoan ? loan : null
    };
}

// 1. GİRİŞ YAPMA

app.post("/api/login", async (req, res) => {
    const { username, password } = req.body || {};

    if (
        typeof username !== "string" ||
        typeof password !== "string"
    ) {
        return res.status(400).json({
            message: "Kullanıcı adı ve şifre gereklidir."
        });
    }

    const users = readUsers();

    const user = users.find(
        u => u.username === username
    );

    if (!user || !(await bcrypt.compare(
        password, user.password
    ))) {
        return res.status(401).json({
            message: "Kullanıcı adı veya şifre yanlış."
        });
    }

    req.session.regenerate(error => {
        if (error) {
            return res.status(500).json({
                message: "Oturum oluşturulamadı."
            });
        }

        req.session.user = {
            id: user.id,
            name: user.name,
            username: user.username,
            role: user.role
        };

        res.json({
            message: "Giriş başarılı.",
            user: req.session.user
        });
    });
});

// 2. ÇIKIŞ YAPMA

app.post("/api/logout", (req, res) => {
    req.session.destroy(error => {
        if (error) {
            return res.status(500).json({
                message: "Çıkış yapılamadı."
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            message: "Çıkış başarılı."
        });
    });
});

// 3. OTURUM BİLGİLERİ

app.get("/api/me", requireLogin, (req, res) => {
    res.json(req.session.user);
});

// 4. TÜM KİTAPLAR

app.get("/api/books", requireLogin, (req, res) => {
    const books = readBooks();
    const loans = readLoans();

    res.json(
        books.map(book =>
            bookWithLoan(book, loans, req.session.user)
        )
    );
});

// 5. KİTAP DETAYI

app.get("/api/books/:id", requireLogin, (req, res) => {
    const books = readBooks();
    const loans = readLoans();

    const book = books.find(
        b => b.id === Number(req.params.id)
    );

    if (!book) {
        return res.status(404).json({
            message: "Kitap bulunamadı."
        });
    }

    res.json(
        bookWithLoan(book, loans, req.session.user)
    );
});

// 6. KİTAP EKLEME - ADMIN

app.post("/api/books", requireAdmin, (req, res) => {
    const data = req.body || {};

    if (!validBook(data)) {
        return res.status(400).json({
            message: "Kitap bilgileri geçersiz."
        });
    }

    const books = readBooks();

    const newBook = {
        id: Date.now(),
        title: data.title.trim(),
        author: data.author.trim(),
        category: data.category.trim(),
        year: data.year,
        pages: data.pages,
        status: "available",
        description: data.description.trim()
    };

    books.push(newBook);

    saveBooks(books);

    res.status(201).json(newBook);
});

// 7. KİTAP DÜZENLEME - ADMIN

app.put("/api/books/:id", requireAdmin, (req, res) => {
    const books = readBooks();

    const index = books.findIndex(
        b => b.id === Number(req.params.id)
    );

    if (index === -1) {
        return res.status(404).json({
            message: "Kitap bulunamadı."
        });
    }

    const data = req.body || {};

    if (!validBook(data)) {
        return res.status(400).json({
            message: "Kitap bilgileri geçersiz."
        });
    }

    books[index] = {
        ...books[index],
        title: data.title.trim(),
        author: data.author.trim(),
        category: data.category.trim(),
        year: data.year,
        pages: data.pages,
        description: data.description.trim()
    };

    saveBooks(books);

    res.json(books[index]);
});

// 8. KİTAP SİLME - ADMIN

app.delete("/api/books/:id", requireAdmin, (req, res) => {
    const books = readBooks();
    const loans = readLoans();

    const id = Number(req.params.id);

    const index = books.findIndex(
        b => b.id === id
    );

    if (index === -1) {
        return res.status(404).json({
            message: "Kitap bulunamadı."
        });
    }

    const activeLoan = loans.find(
        loan =>
            loan.bookId === id &&
            loan.status === "borrowed"
    );

    if (activeLoan) {
        return res.status(409).json({
            message: "Ödünç verilmiş kitap iade edilmeden silinemez."
        });
    }

    books.splice(index, 1);

    saveBooks(books);

    res.json({
        message: "Kitap başarıyla silindi."
    });
});

// 9. KÜTÜPHANE İSTATİSTİKLERİ

app.get("/api/statistics", requireLogin, (req, res) => {
    const books = readBooks();
    const loans = readLoans();

    res.json({
        total: books.length,

        available: books.filter(
            b => b.status === "available"
        ).length,

        borrowed: books.filter(
            b => b.status === "borrowed"
        ).length,

        myBorrowed: loans.filter(
            l =>
                l.userId === req.session.user.id &&
                l.status === "borrowed"
        ).length
    });
});

// 10. AKTİF ÖDÜNÇ KİTAPLAR

app.get("/api/loans", requireLogin, (req, res) => {
    const books = readBooks();
    const loans = readLoans();
    const user = req.session.user;

    const activeLoans = loans.filter(loan =>
        loan.status === "borrowed" &&
        (
            user.role === "admin" ||
            loan.userId === user.id
        )
    );

    const result = activeLoans.map(loan => {
        const book = books.find(
            b => b.id === loan.bookId
        );

        if (!book) return null;

        return bookWithLoan(book, loans, user);
    }).filter(Boolean);

    res.json(result);
});

// 11. ÖDÜNÇ ALMA VE İADE ETME

app.patch(
    "/api/books/:id/status",
    requireLogin,
    (req, res) => {

        const books = readBooks();
        const loans = readLoans();
        const user = req.session.user;

        const book = books.find(
            b => b.id === Number(req.params.id)
        );

        if (!book) {
            return res.status(404).json({
                message: "Kitap bulunamadı."
            });
        }

        const { status } = req.body || {};

        if (!["available", "borrowed"].includes(status)) {
            return res.status(400).json({
                message: "Geçersiz kitap durumu."
            });
        }

        const activeLoan = loans.find(
            loan =>
                loan.bookId === book.id &&
                loan.status === "borrowed"
        );

        // ÖDÜNÇ ALMA

        if (status === "borrowed") {

            if (activeLoan) {
                return res.status(409).json({
                    message: "Bu kitap zaten ödünç alınmış."
                });
            }

            const newLoan = {
                id: Date.now(),
                bookId: book.id,
                bookTitle: book.title,
                userId: user.id,
                username: user.username,
                borrowDate: today(),
                dueDate: getDueDate(),
                returnDate: null,
                status: "borrowed"
            };

            loans.push(newLoan);

            book.status = "borrowed";

            saveLoans(loans);
            saveBooks(books);

            return res.json({
                message: "Kitap başarıyla ödünç alındı.",
                book: bookWithLoan(book, loans, user),
                loan: newLoan
            });
        }

        // İADE ETME

        if (status === "available") {

            if (!activeLoan) {
                return res.status(409).json({
                    message: "Bu kitap zaten kütüphanede mevcut."
                });
            }

            if (
                activeLoan.userId !== user.id &&
                user.role !== "admin"
            ) {
                return res.status(403).json({
                    message: "Başka bir kullanıcının kitabını iade edemezsiniz."
                });
            }

            activeLoan.status = "returned";
            activeLoan.returnDate = today();

            book.status = "available";

            saveLoans(loans);
            saveBooks(books);

            return res.json({
                message: "Kitap başarıyla iade edildi.",
                book: bookWithLoan(book, loans, user),
                loan: activeLoan
            });
        }
    }
);

// 12. ÖDÜNÇ GEÇMİŞİ

app.get("/api/loans/history", requireLogin, (req, res) => {
    const loans = readLoans();
    const user = req.session.user;

    const history = loans.filter(loan =>
        user.role === "admin" ||
        loan.userId === user.id
    );

    res.json(
        history.sort((a, b) => b.id - a.id)
    );
});

// SUNUCUYU BAŞLATMA

synchronizeBooks();

app.listen(PORT, () => {
    console.log(
        "Kitap360 sunucusu çalışıyor: http://localhost:" + PORT
    );
});
