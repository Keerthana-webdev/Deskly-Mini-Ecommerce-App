## Deskly: Mini E-Commerce App
A small shop with a working cart and a checkout preview, built for **InternCircle: Fullstack Web Development, Project 5**. I chose the **mini e-commerce option** (not the quiz).

---
 
### Features
- Catalogue rendered from an array of product objects (10 products)
- Filter by category and sort by price or name
- Add to cart, change quantity, remove items and clear the cart
- Item count badge in the header and a friendly empty-cart message
- Totals calculated with `reduce`, formatted in INR with `toLocaleString("en-IN")`
- Checkout preview in a native `<dialog>`, clearly labelled as a demonstration
- Cart saved in `localStorage` and restored on reload
- Responsive layout, keyboard accessible, visible focus styles, reduced-motion support

---
 
### How totals are calculated
Prices are stored as plain numbers and formatted only when displayed.
- **Subtotal:** `reduce` over the cart lines, adding `price x quantity` for each one.
- **Delivery:** a flat 49 rupees when the subtotal is above 0 and below 999, otherwise free.
- **Discount:** 10% off (rounded to whole rupees) when the subtotal is 5,000 or more.
- **Total:** `subtotal - discount + delivery`.
The rules live in one `CONFIG` object at the top of `app.js`, so they are easy to change.

---
 
### How the cart works
The cart is one object keyed by product id with quantities, for example `{ "3": 2, "7": 1 }`. Items are always found by id, never by array position. `addToCart`, `changeQuantity` and `removeItem` update the object, save it to `localStorage` and re-render the cart. When the cart is loaded, unknown products and invalid quantities are discarded, and each item is capped at 10.

---
 
### Project structure 
```
mini-ecommerce-app/
├── index.html
├── style.css
├── products.js
├── app.js
└── README.md
```
---

### Run locally
1. Clone the repository.
2. Open the folder in VS Code.
3. Right-click `index.html` and choose **Open with Live Server**.

---
 
### Author

#### Keerthana S

 