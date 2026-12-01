
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");

const users = [
    {
        id: 1,
        name: "Kütüphane Yöneticisi",
        username: "admin",
        password: bcrypt.hashSync("Admin123!", 12),
        role: "admin"
    },
    {
        id: 2,
        name: "Kütüphane Kullanıcısı",
        username: "kullanici",
        password: bcrypt.hashSync("Kitap123!", 12),
        role: "user"
    }
];

fs.writeFileSync(
    path.join(__dirname, "users.json"),
    JSON.stringify(users, null, 2),
    "utf8"
);

console.log("Kullanıcı hesapları başarıyla oluşturuldu!");
