// Test-only exact contact coordinates for a 40mm cladding board in a rectangular fixture.
// No production placement behavior is changed or mocked.
export function claddingFixturePosition(room,rotation,offset=1000){
 switch(rotation){case 0:return {x:offset,z:0};case 90:return {x:0,z:offset};case 180:return {x:offset,z:room.d-40};case 270:return {x:room.w-40,z:offset};default:throw Error('Cardinal rotation required');}
}
