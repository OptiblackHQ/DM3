const _ = require('underscore');
const getDaysInBetween = require('./time').getDaysInBetween;

function returnChosenPropValues(propType, values, meta) {

    let chosenValue;
    let arrayOfPossibleValues = [];

    function weighChoices(values) {
        values.forEach(function(propValue) {
            _.times(propValue.frequency, () => {
                arrayOfPossibleValues.push(propValue.value);
            });
        });
    }

    if (propType === 'string') {
        
        try {
            //weighChoices(values);
            //chosenValue = chance.pickone(arrayOfPossibleValues);
            chosenValue = chance.weighted(values.map(propValue => propValue.value), values.map(propValue => propValue.frequency));
        } catch (e) {
            console.error(`failed to choose a string on:`);
            console.log(JSON.stringify(values, null, 2));
        }


    }
    if (propType === 'list') {
        try {
            weighChoices(values);

            let manyValues = chance.pickset(arrayOfPossibleValues, chance.getInteger({
                min: 1,
                max: values.length
            }));

            //use a set to remove duplicates
            chosenValue = [...new Set(manyValues)];
        } catch (e) {
            console.error(`failed to choose a list on:`);
            console.log(JSON.stringify(values, null, 2));
        }

    }
    if (propType === 'bool') {
        try {
            //weighChoices(values);
           // chosenValue = chance.pickone(arrayOfPossibleValues);
           chosenValue = chance.weighted(values.map(propValue => propValue.value), values.map(propValue => propValue.frequency));
        } catch (e) {
            console.error(`failed to choose a bool on:`);
            console.log(JSON.stringify(values, null, 2));
        }

    }

    if (propType === 'number') {
        try {
            chosenValue = chance.getInteger({
                min: values.min,
                max: values.max,
                median: values.median
            });
        } catch (e) {
            console.error(`failed to choose a number on:`);
            console.log(JSON.stringify(values, null, 2));
        }

    }
    if (propType === 'date') {
        try {
            chosenValue = chance.pickone(getDaysInBetween(values.first, values.last));
        } catch (e) {
            console.error(`failed to choose a date on:`);
            console.log(JSON.stringify(values, null, 2));
        }

    }

    if (chosenValue === undefined) {
        chosenValue = "";
    }


    return chosenValue;


}

function groupProps(propKey, min, max) {
    let chosenGroup = chance.getInteger({
        min,
        max
    });
    return {
        [propKey]: [`${propKey}_${chosenGroup.toString()}`]
    };
}




exports.returnChosenPropValues = returnChosenPropValues;
exports.groupProps = groupProps;