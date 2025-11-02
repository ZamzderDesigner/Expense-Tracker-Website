# Expense Tracker

A simple, single-user expense tracking web application built with HTML, CSS, and vanilla JavaScript.

## Features

- **Add Expenses**: Track your daily expenses by category (Fuel, Food, Travel, Shopping, Bills, Entertainment, Other)
- **View All Expenses**: See all your expenses in a sortable table with date, amount, category, and description
- **Analytics Dashboard**: 
  - This Month summary with category breakdown
  - This Week summary showing expenses from the last 7 days
  - Monthly category breakdown chart
  - Weekly trend chart (last 4 weeks)
- **Data Persistence**: All data is stored in your browser's local storage

## How to Use

1. Open `index.html` in your web browser
2. Fill in the expense form:
   - Select a date
   - Enter the amount
   - Choose a category
   - Optionally add a description
3. Click "Add Expense" to save
4. View your expenses in the table below
5. Check the analytics section for insights into your spending

## Files

- `index.html` - Main HTML structure
- `style.css` - Styling and layout
- `script.js` - Core functionality and data management
- `README.md` - This file

## Data Storage

All expenses are stored in your browser's local storage. This means:
- Your data persists between browser sessions
- Your data is private to your browser
- Clearing browser data will delete your expenses

## Browser Support

Works on all modern browsers that support:
- HTML5
- CSS3
- ES6 JavaScript
- Local Storage API

