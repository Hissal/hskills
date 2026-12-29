'use strict';
const slots = require('../data/slots.json');
const shows = require('../data/shows.json');

const findShow = name => shows.find(show => show.name.toLowerCase() === name.toLowerCase());
const slotOf = show => slots.find(slot => slot.show === show.name);
const slotsOn = day => slots.filter(slot => slot.day.toLowerCase() === day.toLowerCase()).sort((a, b) => a.hour - b.hour);
const clock = (hour, minute = 0) => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

module.exports = { findShow, slotOf, slotsOn, clock };
