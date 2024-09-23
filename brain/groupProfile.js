const writeGroupToFile = require('./writeToFile.js').writeToFileSync;
const getProp = require('./propertyTypes').returnChosenPropValues;
const companyList = require('./defaults/companies.js');
const _ = require('underscore');
const getRandomTime = require('./time.js').getRandomTimeInThePast;


let shuffledCompanyList = _.shuffle(companyList);

function buildGroupProfile(group, config) {
    let numOfProfiles = group.groupValues.max;
    let groupProps = group.groupProfileProps;
    let groupKey = group.groupKey;


    for (let i = 1; i < numOfProfiles + 1; i++) {
        

        //group props specified by the user
        let addedGroupProps = {};
        if (groupProps) {
            groupProps.forEach(function(groupProp) {
                let chosenValue = getProp(groupProp.dataType, groupProp.values);
                addedGroupProps[groupProp.propName] = chosenValue;
            });
        }

        //collect all attributes    
        let profile = {
            token: config.token,
            $group_key: groupKey,
            $group_id: `${groupKey}_${i.toString()}`,
            $time: getRandomTime(),
            "$set": {
                //$name: profileName,
                    ...addedGroupProps
            }
        };

        writeGroupToFile(profile, 'groups');
    }
}

// //unused; delegated to ../controller/transformer.js
// function getName(type, group, number) {	
// 	if (type.includes('company')) {
// 		if (shuffledCompanyList.length > 0) {
// 			return shuffledCompanyList.pop();
// 		}
// 		//we have exhausted the company list
// 		else {			
// 			return chance.company();
// 		}
// 	}

// 	else {
// 		let namePrefix = group.groupKey.split('_')[0];
// 		return `${namePrefix}: ${number.toString()}`;

// 	}

// }








exports.buildGroupProfile = buildGroupProfile;