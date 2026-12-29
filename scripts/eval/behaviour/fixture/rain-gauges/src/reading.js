'use strict';

const toCounty = ({gauge, at, rain}) => ({station: gauge, time: at, millimetres: rain});

module.exports = {toCounty};
