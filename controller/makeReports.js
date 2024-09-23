const fetch = require('node-fetch');
const Chance = require('chance');
const dayjs = require('dayjs');
const { URLSearchParams } = require('url');
const MixpanelTracker = require('mixpanel');
const analytics = MixpanelTracker.init('51400bd3120a510b90a42bb3932c55f4');
analytics.set_config({
    debug: process.env.NODE_ENV.includes('dev')
});



async function setSessionTime(creds, workspace, dashId, time = 7200, version = 1) {
    let authString = 'Basic ' + Buffer.from(creds.serviceAcct + ":" + creds.pass).toString('base64');
    const encodedParams = new URLSearchParams();

    encodedParams.set('timeout_secs', time);
    encodedParams.set('version', version);

    let url = `https://mixpanel.com/projects/${workspace}/session-settings/update`;

    let options = {
        method: 'POST',
        headers: {
            'content-type': 'application/x-www-form-urlencoded',
            'Authorization': authString
        },
        body: encodedParams
    };

    let response = await fetch(url, options)
        .then(res => res.json())
        .then(json => console.log(json))
        .catch(err => console.error('error:' + err));

    return response;
}

async function makeInsightsReport(creds, workspace, dashId, eventNames = ["$all_events"], title = "foo", desc = "bar", method = "total", time = 30, windowRange = "day", eachDataPointTime = "day", simpleGrouping = false) {
    let url = `https://mixpanel.com/api/app/workspaces/${workspace}/dashboards/${dashId}/`;

    let data = {
        "type": "insights",
        "name": title,
        "description": desc,
        "icon": "line",
        "dashboard_id": dashId,
        "global_access_type": "on"
    };

    let showSection = eventNames.map((eventName) => {
        let reportCriteria = {
            "dataset": "$mixpanel",
            "value": {
                "name": eventName,
                "resourceType": "events"
            },
            "resourceType": "events",
            "profileType": null,
            "search": "",
            "dataGroupId": null,
            "math": method,
            "perUserAggregation": null,
            "property": null
        }

        return reportCriteria;

    })

    let params = {
        "sections": {
            "show": showSection,
            "cohorts": [],
            "group": [],
            "filter": [],
            "formula": [],
            "time": [{
                "dateRangeType": "in the last",
                "window": {
                    "value": time,
                    "unit": windowRange
                },
                "unit": eachDataPointTime
            }]
        },
        "columnWidths": {
            "bar": {}
        },
        "displayOptions": {
            "chartType": "line",
            "plotStyle": "standard",
            "analysis": "linear",
            "value": "absolute"
        },
        "sorting": {
            "bar": {
                "sortBy": "column",
                "colSortAttrs": [{
                    "sortBy": "value",
                    "sortOrder": "desc"
                }]
            },
            "line": {
                "sortBy": "value",
                "sortOrder": "desc"
            },
            "table": {
                "sortBy": "column",
                "colSortAttrs": [{
                    "sortBy": "label",
                    "sortOrder": "asc"
                }]
            }
        },
        "global_access_type": "on"
    };

    //session start events require another param
    if (params.sections.show[0].value.name === "$session_start") {
        params.sections.show[0].value.session_event = "start";
    }


    if (simpleGrouping) {
        params.sections.group = [{
            "dataset": "$mixpanel",
            "value": "dmCohort",
            "resourceType": "events",
            "profileType": null,
            "search": "",
            "dataGroupId": null,
            "propertyType": "string",
            "typeCast": null,
            "unit": null
        }, {
            "dataset": "$mixpanel",
            "value": "$event_name",
            "resourceType": "events",
            "profileType": null,
            "search": "",
            "dataGroupId": null,
            "propertyType": "string",
            "typeCast": null,
            "unit": null
        }];
    }


    //stringify params
    data.params = JSON.stringify(params);


    return await makeRequest(url, creds, data);
}


async function makeFunnelsReport(creds, workspace, dashId, arrayOfEventNames, title = "Fun Fun Funnels!", desc = "conversion over time", convertTime = 7, from = 3, unit = "month", lengthUnit = "day", isLooseOrder = false) {
    let url = `https://mixpanel.com/api/app/workspaces/${workspace}/dashboards/${dashId}/`;

    //different title for any order
    if (isLooseOrder) {
        desc += ` (over many paths)`
    }

    let data = {
        "type": "funnels",
        "name": title,
        "description": desc,
        "dashboard_id": dashId,
        "global_access_type": "on"
    };

    function makeStep(event) {
        return {
            "step_label": event,
            "event": event,
            "bool_op": "and",
            "property_filter_params_list": []
        };
    }

    let params = {
        "stat_sig_control": [],
        "chart_type": "chart",
        "count_type": "unique",
        "date_range": {
            "type": "in the last",
            "from_date": {
                "unit": unit,
                "value": from
            },
            "to_date": "$now"
        },
        "time_comparison": null,
        "exclusions": [],
        "filter_by_cohort": "{}",
        "length": convertTime,
        "length_unit": lengthUnit,
        "time_buckets": {
            "min": 0,
            "max": 2592000,
            "offset": 0,
            "bucket_size": 172800,
            "is_drilled_down": false
        },
        "frequency_buckets": {
            "min": 1,
            "max": 20,
            "offset": 0,
            "bucket_size": 1
        },
        "trend_unit": lengthUnit,
        "trend_count_type": "linear",
        "funnel_order": "loose",
        "version": 2,
        "steps": [],
        "selectedSegments": [{
            "color": "#7856FF",
            "key": "$overall"
        }],
        "selectMode": "positional",
        "selectedTableColumns": {
            "stat-sig": true,
            "conv-prev-step": true,
            "conv-first-step": false,
            "count": true,
            "time-prev-step": true,
            "time-first-step": false
        },
        "eventIndex": null,
        "trendType": "conversion",
        "aggregateType": "Distribution",
        "frequencyType": "ConversionRate",
        "frequencyVizType": "Bar",
        "ttcVizType": "Bar",
        "ttcValueRepresentation": "relative",
        "frequencyValueRepresentation": "relative",
        "sortField": "statSig",
        "sortOrder": 1
    };

    //loose order params
    if (isLooseOrder) {
        params = {
            "stat_sig_control": [],
            "chart_type": "sankey",
            "count_type": "general",
            "date_range": {
                "type": "in the last",
                "from_date": {
                    "unit": unit,
                    "value": from
                },
                "to_date": "$now"
            },
            "time_comparison": null,
            "exclusions": [],
            "filter_by_cohort": "{}",
            "length": convertTime,
            "length_unit": lengthUnit,
            "time_buckets": {
                "min": 0,
                "max": 28800,
                "offset": 0,
                "bucket_size": 1800,
                "is_drilled_down": false
            },
            "frequency_buckets": {
                "min": 1,
                "max": 20,
                "offset": 0,
                "bucket_size": 1
            },
            "trend_unit": lengthUnit,
            "trend_count_type": "linear",
            "funnel_order": "any",
            "version": 2,
            "steps": [],
            "savedLegend": [],
            "selectedSegments": [{
                "color": "#7856FF",
                "key": "$overall"
            }],
            "selectMode": "positional",
            "selectedTableColumns": {
                "stat-sig": true,
                "conv-prev-step": true,
                "conv-first-step": false,
                "count": true,
                "time-prev-step": true,
                "time-first-step": false
            },
            "ttcVizType": "Bar",
            "frequencyVizType": "Bar",
            "stepsVizType": "Steps",
            "eventIndex": null,
            "trendType": "conversion",
            "frequencyType": "ConversionRate",
            "ttcValueRepresentation": "relative",
            "frequencyValueRepresentation": "relative",
            "sortField": "statSig",
            "sortOrder": 1,
            "is_step_any_order": arrayOfEventNames.map(name => true)
        }
    }

    //push events into steps
    arrayOfEventNames.forEach(function (event) {
        params.steps.push(makeStep(event));
    });

    data.params = JSON.stringify(params);

    return await makeRequest(url, creds, data);
}

async function makeDMCohort(creds, workspace, cohortName) {
    let url = `https://mixpanel.com/api/app/workspaces/${workspace}/cohorts/`

    let data = {
        "name": cohortName,
        "global_access_type": "on",
        "description": `a cohort of ${cohortName}(s)`,
        "groups": [{
            "type": "cohort_group",
            "event": {
                "resourceType": "cohort",
                "value": "$all_users",
                "label": "All Users"
            },
            "filters": [{
                "resourceType": "user",
                "propertyName": "dmCohort",
                "propertyObjectKey": null,
                "propertyDefaultType": "string",
                "propertyType": "string",
                "filterOperator": "equals",
                "filterValue": [cohortName]
            }],
            "filtersOperator": "and",
            "behavioralFiltersOperator": "and",
            "groupingOperator": null,
            "property": null,
            "dataGroupId": ""
        }]
    }


    let newCohort = await makeRequest(url, creds, data, `POST`, false);
    return newCohort
}

async function makeStandardCohort(creds, workspace, createdProj = {}, cohortName = `power users`, numEvents = 30, withinDays = 3, filterOperator = "is at least") {
    let url = `https://mixpanel.com/api/app/workspaces/${workspace}/cohorts/`
    let data = {
        "name": cohortName,
        "description": `users who did ${numEvents} or more events within ${withinDays} days`,
        "groups": [{
            "type": "cohort_group",
            "event": {
                "resourceType": "cohort",
                "value": "$all_users",
                "label": "All Users"
            },
            "filters": [{
                "customProperty": {
                    "name": "",
                    "description": "",
                    "behavior": {
                        "filters": [],
                        "aggregationOperator": "total",
                        "aggregationOperatorPerUser": null,
                        "event": {
                            "value": "$mp_anything_event",
                            "label": "Any event",
                            "isRecentlyUsed": false
                        },
                        "filtersOperator": "and",
                        "behavioralFiltersOperator": "and",
                        "property": null,
                        "dateRange": {
                            "type": "in the last",
                            "window": {
                                "value": withinDays,
                                "unit": "day"
                            }
                        }
                    }
                },
                "customPropertyId": null,
                "dataGroupId": null,
                "tempDataGroupId": null,
                "resourceType": "user",
                "propertyName": null,
                "propertyObjectKey": null,
                "propertyDefaultType": "number",
                "propertyType": "number",
                "filterOperator": filterOperator,
                "filterValue": numEvents
            }],
            "filtersOperator": "and",
            "behavioralFiltersOperator": "and",
            "groupingOperator": null,
            "property": null,
            "dataGroupId": ""
        }]
    }
    let newCohort = await makeRequest(url, creds, data, `POST`, false);

    // share cohort
	let projectId = createdProj.ids.projectId
    let shareURL = `https://mixpanel.com/api/app/projects/${projectId}/shared-entities/cohorts/${newCohort.id}/upsert`
    let shareData = { "id": newCohort.id, "projectShares": [{ "id": projectId, "canEdit": true }] }
    try {
       let share =  await makeRequest(shareURL, creds, shareData, `POST`, false)
	   newCohort.sharedRes = share;
    } catch (e) {
    
    }

    return newCohort
}

async function makeCohortsOverTime(creds, workspace, dashId, cohorts, title = `cohorts over time`, desc = `trend of membership`) {
    let url = `https://mixpanel.com/api/app/workspaces/${workspace}/dashboards/${dashId}/`;
    let data = {
        "type": "insights",
        "name": title,
        "description": desc,
        "icon": "line",
        "dashboard_id": dashId,
        "global_access_type": "on",
    }

    let letters = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P"]

    let showCohorts = cohorts.map((cohort, index) => {
        return {
            dataset: "$mixpanel",
            resourceType: "cohorts",
            profileType: null,
            search: "",
            dataGroupId: null,
            math: "unique",
            perUserAggregation: null,
            property: null,
            labelPrefix: `${letters[index]}. `,
            value: {
                id: cohort.id,
                name: cohort.name,
                resourceType: "cohorts"
            }
        }
    })

    let params = {
        "sections": {
            "show": showCohorts,
            "cohorts": [],
            "group": [],
            "filter": [],
            "formula": [],
            "time": [{
                "unit": "day",
                "value": 30
            }]
        },
        "columnWidths": {
            "bar": {}
        },
        "displayOptions": {
            "chartType": "line",
            "plotStyle": "standard",
            "analysis": "linear",
            "value": "absolute"
        },
        "sorting": {
            "bar": {
                "sortBy": "column",
                "colSortAttrs": [{
                    "sortBy": "value",
                    "sortOrder": "desc"
                }]
            },
            "line": {
                "sortBy": "value",
                "sortOrder": "desc",
                "valueField": "averageValue",
                "colSortAttrs": [{
                    "sortBy": "value",
                    "sortOrder": "desc",
                    "valueField": "averageValue"
                }]
            },
            "table": {
                "sortBy": "column",
                "colSortAttrs": [{
                    "sortBy": "label",
                    "sortOrder": "asc"
                }]
            },
            "insights-metric": {
                "sortBy": "value",
                "sortOrder": "desc",
                "valueField": "totalValue",
                "colSortAttrs": [{
                    "sortBy": "value",
                    "sortOrder": "desc",
                    "valueField": "totalValue"
                }]
            },
            "pie": {
                "sortBy": "value",
                "sortOrder": "desc",
                "valueField": "totalValue",
                "colSortAttrs": [{
                    "sortBy": "value",
                    "sortOrder": "desc",
                    "valueField": "totalValue"
                }]
            }
        }
    }

    //stringify params
    data.params = JSON.stringify(params);


    return await makeRequest(url, creds, data);
}

async function makeProfilesReport(creds, workspace, dashId, prop = `$os`, title = `User Segmentation`, desc = `subsets of users`) {
    let url = `https://mixpanel.com/api/app/workspaces/${workspace}/dashboards/${dashId}/`;
    let data = {
        "type": "insights",
        "name": title,
        "description": desc,
        "icon": "pie",
        "dashboard_id": dashId,
        "global_access_type": "on"
    }

    let params = {
        "sections": {
            "show": [{
                "dataset": "$mixpanel",
                "value": {
                    "name": "$all_people",
                    "resourceType": "people"
                },
                "resourceType": "people",
                "profileType": "people",
                "search": "",
                "dataGroupId": null,
                "math": "total",
                "perUserAggregation": null,
                "property": null
            }],
            "cohorts": [],
            "group": [{
                "dataset": "$mixpanel",
                "value": prop,
                "resourceType": "people",
                "profileType": null,
                "search": "",
                "dataGroupId": null,
                "propertyType": "string",
                "typeCast": null,
                "unit": null
            }],
            "filter": [],
            "formula": [],
            "time": [{
                "unit": "day",
                "value": 30
            }]
        },
        "columnWidths": {
            "bar": {}
        },
        "displayOptions": {
            "chartType": "pie",
            "plotStyle": "standard",
            "analysis": "linear",
            "value": "absolute"
        },
        "sorting": {
            "bar": {
                "sortBy": "column",
                "colSortAttrs": [{
                    "sortBy": "value",
                    "sortOrder": "desc"
                }, {
                    "sortBy": "value",
                    "sortOrder": "desc"
                }]
            },
            "line": {
                "sortBy": "value",
                "sortOrder": "desc",
                "valueField": "averageValue",
                "colSortAttrs": [{
                    "sortBy": "value",
                    "sortOrder": "desc",
                    "valueField": "averageValue"
                }]
            },
            "table": {
                "sortBy": "column",
                "colSortAttrs": [{
                    "sortBy": "label",
                    "sortOrder": "asc"
                }, {
                    "sortBy": "label",
                    "sortOrder": "asc"
                }]
            },
            "insights-metric": {
                "sortBy": "value",
                "sortOrder": "desc",
                "valueField": "totalValue",
                "colSortAttrs": [{
                    "sortBy": "value",
                    "sortOrder": "desc",
                    "valueField": "totalValue"
                }]
            },
            "pie": {
                "sortBy": "value",
                "sortOrder": "desc",
                "valueField": "totalValue",
                "colSortAttrs": [{
                    "sortBy": "value",
                    "sortOrder": "desc",
                    "valueField": "totalValue"
                }]
            }
        }
    }

    //stringify params
    data.params = JSON.stringify(params);


    return await makeRequest(url, creds, data);
}
async function makeRetentionReport(creds, workspace, dashId, events, title = "Retention", desc = "cohort retention over time", time = 30) {
    let url = `https://mixpanel.com/api/app/workspaces/${workspace}/dashboards/${dashId}/`;

    let data = {
        "type": "retention",
        "name": title,
        "description": desc,
        "dashboard_id": dashId,
        "global_access_type": "on"
    };

    let params = {
        "date_unit": "day",
        "retention_unit": "day",
        "bucket_sizes": [],
        "date_range": {
            "from_date": {
                "unit": "day",
                "value": time
            },
            "to_date": "$now",
            "type": "in the last"
        },
        "chart_type": "table",
        "event": "$mp_anything_event",
        "filters": [],
        "filters_op": "and",
        "born_event": "$mp_anything_event",
        "born_filters": [],
        "born_filters_op": "and",
        "retention_type": "birth",
        "filter_by_cohort": {},
        "filter_by_event": {},
        "segmentation_event": "$mp_anything_event",
        "group_by": [{
            "event": {
                "resourceType": "event",
                "propertyType": "string",
                "propertyName": "$event_name",
                "propertyDefaultType": "string"
            }
        }],
        "data_group_id": null,
        "percentage_view": true,
        "cumulative": true,
        "unbounded_retention": false,
        "selected_segments": events,
        "expanded_segments": [],
        "sorting": {
            "colSortAttrs": [{
                "sortBy": "value",
                "sortOrder": "desc",
                "valueField": "size"
            }],
            "sortBy": "value",
            "sortOrder": "desc",
            "valueField": "size"
        },
        "retention_bucket": 0,
    };

    //params.selected_segments = segments;

    data.params = JSON.stringify(params);

    return await makeRequest(url, creds, data);
}


async function makeFlowsReport(creds, workspace, dashId, events = ["$session_start"], title = "User Journeys", desc = "How do users navigate across sessions?", window = 5, time = 30, unit = "day") {
    let url = `https://mixpanel.com/api/app/workspaces/${workspace}/dashboards/${dashId}/`;

    let data = {
        type: "flows",
        name: title,
        icon: "top-paths",
        description: desc,
        dashboard_id: dashId,
        global_access_type: "on",
    }

    let steps = events.map((ev) => {
        return {
            "step_label": ev,
            "forward": 0,
            "event": ev,
            "property_filter_params_list": []
        }
    })

    let params = {
        "anchorPosition": "step",
        "anchor_position": 1,
        "cardinality": 3,
        "maxResults": 50,
        "cardinality_threshold": 3,
        "collapse_repeated": false,
        "count_type": "unique",
        "date_range": {
            "type": "in the last",
            "from_date": {
                "unit": unit,
                "value": time
            },
            "to_date": "$now"
        },
        "exclusions": [],
        "filter_by_cohort": "{}",
        "flows_merge_type": "graph",
        "show_custom_events": true,
        "segments": [],
        "steps": steps,
        "conversion_window": {
            "value": window,
            "unit": "session"
        },
        "version": "1",
        "hidden_events": [],
        "graph_sort_priority": "absolute",
        "alignment": [1, 0, 0, 0],
        "funnelParams": null,
        "maxSteps": -1,
        "chartType": "sankey",
        "reverse": false
    }


    data.params = JSON.stringify(params);
    return await makeRequest(url, creds, data);

}

async function makeImpactReport(creds, workspace, dashId, firstEvent, secondEvent, title = "Impactful Features", desc = "adoption v.s. non-adoption over time", since, time = 7) {
    let url = `https://mixpanel.com/api/app/workspaces/${workspace}/bookmarks`;

    let data = {
        name: title,
        description: desc,
        global_access_type: "on",
        icon: "analysis-logarithmic",
        dashboard_id: null,
        type: "launch-analysis"
    };

    let params = {
        "dateRange": {
            "type": "since",
            "from": since
        },
        "filters": [],
        "launchEventEntry": {
            "aggregationOperator": "total",
            "aggregationOperatorPerUser": null,
            "event": {
                "label": firstEvent,
                "value": firstEvent
            },
            "filters": [],
            "filtersOperator": "and",
            "property": null,
            "type": "event_launch",
            "dateRange": {
                "type": "since",
                "from": since
            }
        },
        "metricEventEntries": [{
            "aggregationOperator": "total",
            "aggregationOperatorPerUser": null,
            "event": {
                "label": secondEvent,
                "value": secondEvent
            },
            "filters": [],
            "filtersOperator": "and",
            "property": null,
            "type": "event"
        }],
        "queryType": "relative",
        "title": "ttitle",
        "windowInterval": time,
        "windowUnit": "day",
        "description": "desc"
    };

    data.params = JSON.stringify(params);

    return await makeRequest(url, creds, data, `POST`, false);
}


async function makeLexiconTags(creds, workspace, cohorts) {
    let url = `https://mixpanel.com/api/app/workspaces/${workspace}/data-definitions/events`;
    let tempData = []
    let data = { "events": [] }
    //random events
    let randomEvents = Array.from(new Set(cohorts.filter(cohort => cohort.randomEvents).map(cohort => cohort.randomEvents.events.map(e => e.eventName)).flat()))
    randomEvents.forEach((ev) => { tempData.push({ name: ev, tags: ["misc behaviors"] }) })

    //all journeys
    const allFlows = cohorts.filter(cohort => cohort.eventFlows).map(cohort => cohort.eventFlows.map(flow => flow)).flat().map(function (flow) {
        return {
            name: flow.meta.flowName,
            events: flow.events.map(e => e.eventName)
        }
    })
    const uniqueFlows = allFlows.reduce(function (previous, current) {
        var object = previous.filter(object => object.name === current.name);
        if (object.length == 0) {
            previous.push(current);
        }
        return previous;
    }, []);
    uniqueFlows.forEach((flow) => {
        let tag = flow.name;
        flow.events.forEach((ev) => {
            tempData.push({
                "name": ev,
                "tags": [tag]
            })
        })
    });

    const uniqueEvents = Array.from(new Set(tempData.map(e => e.name)));
    uniqueEvents.forEach((event) => {
        let tags = tempData.filter(e => e.name === event).map(e => e.tags).flat()
        data.events.push({
            "name": event,
            tags
        })
    })

    //dedupe tags
    data.events.forEach((dfn) => {
        dfn.tags = Array.from(new Set(dfn.tags))
    })

    let createdTags = await makeRequest(url, creds, data, "PATCH", false);
    return createdTags;
}


async function makeRequest(url, creds, data, method = "PATCH", useNewWrapper = true) {
    let authString = 'Basic ' + Buffer.from(creds.acct + ":" + creds.secret).toString('base64');
    let payload;
    if (useNewWrapper) {
        payload = {
            "content": {
                "action": "create",
                "content_type": "report",
                "content_params": {
                    "bookmark": data
                }
            }
        }
    } else {
        payload = data
    }

    let response = await fetch(url, {
            method: method,
            headers: {
                Authorization: authString
            },
            body: JSON.stringify(payload)
        })
        .then(response => response.json());

    return response?.results;
}


function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
}

module.exports = {
    makeInsightsReport,
    makeFunnelsReport,
    makeFlowsReport,
    makeRetentionReport,
    makeImpactReport,
    makeDMCohort,
    makeStandardCohort,
    makeLexiconTags,
    makeCohortsOverTime,
    makeProfilesReport
}