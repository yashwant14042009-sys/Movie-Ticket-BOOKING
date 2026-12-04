# BookMyShowcase: Indian Theatre and Live Event Ticket Booking

BookMyShowcase is an interactive ticket booking application built with HTML, CSS, and JavaScript featuring local Indian theatres, IST showtimes, real-time INR cost calculation, a shaded 3D auditorium seat model, and confirmation page redirection.

## Features

1. **Local Indian Theatres and Showtimes (`index.html`)**
   - Filterable by city (Mumbai, Bengaluru, Chennai, Hyderabad, New Delhi): Prithvi Theatre, Ranga Shankara, Kalakshetra Auditorium, Ravindra Bharathi, Siri Fort Auditorium, and NCPA Tata Theatre.
   - Clicking any IST showtime pre-loads the event, theatre, and showtime into the booking counter.
2. **Reservation Form and Dynamic JavaScript Cost Calculation (`script.js`)**
   - Collects attendee full name, event type, local Indian theatre, showtime, auditorium seat section, and number of tickets (1 to 12).
   - Dynamically computes unit price, subtotal, five percent convenience fee, and total cost in INR (`Rs.`).
3. **Confirmation Page Redirect (`confirmation.html`)**
   - Validates inputs and redirects to `confirmation.html` with booking ID, seat allocation, and itemized INR breakdown.
4. **3D Architectural Models**
   - Shaded 3D Polygon Auditorium Canvas: Lambertian directional lighting, Z-sorted curved seating tiers, cantilevered balcony, pleated proscenium curtains, lighting truss, camera presets, drag-to-orbit, zoom, and live reserved-seat highlighting.
   - 3D Physical Ticket Pass: CSS `preserve-3d` double-sided ticket stub with drag-to-tilt and 180-degree flip controls.
5. **Legal Pages**
   - Includes `terms.html` (Terms of Service) and `privacy.html` (Privacy Policy).

## Uploading to GitHub via Git

```bash
git remote add origin https://github.com/<your-username>/bookmyshowcase.git
git branch -M main
git push -u origin main
```
