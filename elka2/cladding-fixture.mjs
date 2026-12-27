// Test-only exact contact coordinates for a wall-contact components (40 mm cladding, 450 mm default floating cabinet) in a rectangular fixture.
// No production placement behavior is changed or mocked.
export function claddingFixturePosition(room,rotation,offset=1000,depth=40){
 switch(rotation){case 0:return {x:offset,z:0};case 90:return {x:0,z:offset};case 180:return {x:offset,z:room.d-depth};case 270:return {x:room.w-depth,z:offset};default:throw Error('Cardinal rotation required');}
}
