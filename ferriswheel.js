// Global variables
var gl;
var squareBuffer;
var program;
var delay = 20;
var canvas;
var worldCoordinates;
var worldOrigin = vec2h(-10, -10);
var worldMax = vec2h(10, 10); 
var worldHeight = worldMax[0] - worldOrigin[0];
var worldWidth = worldMax[1] - worldOrigin[1];
var colorLoc;
var square_color_vals = [1.0, 1.0, 1.0, 1.0]; // WHITE
var spoke_color_vals = [0.0, 0.0, 1.0, 1.0]; //BLUE
var spoke_color_vals_2 = [0.0, 1.0, 0.0, 1.0]; //GREEN
var chair_color_vals = [1.0, 0.0, 0.0, 1.0]; //RED
var rotatingAngle = 0; // Angle for rotating spokes
var cx = (worldMax[0] + worldOrigin[0]) / 2; //world x-coord center
var cy = (worldMax[1] + worldOrigin[1]) / 2; //world y-coord center

var chairAngleBound = .25;
var chairAngle = 0;
var charAngleDirection = .01;

// Your GL program starts after the HTML page is loaded, indicated
// by the onload event
window.onload = function init() {
    // get the canvas handle from the document's DOM
    canvas = document.getElementById("gl-canvas");

    // initialize webgl, returns gl context (handle to the drawing canvas)
    gl = initWebGL(canvas);

    // check for errors
    if (!gl) { 
        alert("WebGL isn't available");
        return;
    }

    // specify viewing surface geometry to display your drawings
    gl.viewport(0, 0, canvas.width, canvas.height);

    // clear the display with a background color
    gl.clearColor(0.7, 0.7, 0.7, 1.0);

    // Initialize and load shaders -- all work done in init_shaders.js
    program = initShaders(gl, "vertex-shader", "fragment-shader");

    // make this the current shader program
    gl.useProgram(program);

    colorLoc = gl.getUniformLocation(program, "vertColor");

    // Create buffers for points and colors
    squareBuffer = gl.createBuffer();

    loc = gl.getUniformLocation(program, "ndcMatrix");
    let ndcMatrix = worldToNDCMatrix();
    gl.uniformMatrix3fv(loc, false, flatten(ndcMatrix));

    // Render loop
    render();
};

// Spoke vertices 
function getSpokeVertices() {
    return [
        [0.0, 0.0],  
        [1.0, 0.0]  
    ];
}

// Square vertices
function getSquareVertices() { 
	// triangle 1
	vertices = [];
	vertices.push([ -.5,  -.5]); 
	vertices.push([-0.5,  0.5]); 
	vertices.push([ 0.5, -0.5]); 

	// triangle 2
	vertices.push([ 0.5,  0.5]); 
	vertices.push([ -0.5, 0.5]); 
	vertices.push([ 0.5,  -0.5]); 

	num_triangles = 2;

	return vertices;
}

// Chair vertices
function getChairVertices(){
    return [
        [-.5,0],
        [.5,0],
        [-.5,0],
        [-.5,-1],
        [.5,1],
        [.5,-1]
    ]
}

// Render
function render() {
    gl.clear(gl.COLOR_BUFFER_BIT);

    renderSpokes();
    renderChairs()
    renderSquare();

    rotatingAngle += .005; // Animation rotation

    chairAngle += charAngleDirection; // Chair swing rotation

    // Chair swing bounds
    if (chairAngle >= chairAngleBound){
        charAngleDirection = -.01;
    }
    if (chairAngle <= -chairAngleBound){
        charAngleDirection = .01;
    }


    setTimeout(
        function () { requestAnimFrame(render); }, delay
    );
}

// Draws spokes
function renderSpokes() {
    let vertices = getSpokeVertices(); 
    let scaleM = scale3x3(.4 * worldWidth, 1); 

    for (let i = 0; i < 12; i++) {

        // Draws first set of spokes
        let rotationAngle = i * Math.PI / 6;  
        let rotationM = rotate3x3(rotationAngle);
        let animatedRotation = rotate3x3(rotatingAngle);
        let translateM = translate3x3(cx, cy);

        let transform = matMult(translateM, matMult(animatedRotation, matMult(rotationM,scaleM)));
        let transformedVertices = transformVertices(vertices, transform);
        updateBuffers(transformedVertices);
        gl.uniform4fv(colorLoc, spoke_color_vals);
        gl.drawArrays(gl.LINES, 0, 2);

        // Draws second set of spokes
        rotationAngle = i * Math.PI / 6 + Math.PI / 60;
        rotationM = rotate3x3(rotationAngle);
        animatedRotation = rotate3x3(rotatingAngle);
        translateM = translate3x3(cx, cy);

        transform = matMult(translateM, matMult(animatedRotation, matMult(rotationM,scaleM)));

        transformedVertices = transformVertices(vertices, transform);
        updateBuffers(transformedVertices);
        gl.uniform4fv(colorLoc, spoke_color_vals_2);
        gl.drawArrays(gl.LINES, 0, 2);
    }
}

// Draws square
function renderSquare() {
    let vertices = getSquareVertices(); 
    let scaleM = scale3x3(.05 * worldWidth, .05 * worldHeight);
    let translateM = translate3x3(cx, cy);

    let transform = matMult(translateM, scaleM);
    let transformedVertices = transformVertices(vertices, transform);

    updateBuffers(transformedVertices);

    gl.uniform4fv(colorLoc, square_color_vals);
    gl.drawArrays(gl.TRIANGLES, 0, 6); 
}

// Draws Chair
function renderChairs() {
    let vertices = getChairVertices(); 

    let scaleM = scale3x3(.1 * worldWidth, .1 * worldHeight); 

    for (let i = 0; i < 12; i++) {
        let rotationAngle = i * Math.PI / 6; 
        let rotationM = rotate3x3(rotationAngle);
        let oppositeAngle = - rotatingAngle - rotationAngle;
        let oppRotateM = rotate3x3(oppositeAngle);
        let chairRot = rotate3x3(chairAngle);
        let animatedRotation = rotate3x3(rotatingAngle);
        let translateM = translate3x3(cx, cy);
        let translateToSpoke = translate3x3(.4 * worldWidth,0);

        let transform = matMult(translateM, matMult(animatedRotation, matMult(rotationM, matMult(translateToSpoke, matMult(oppRotateM, matMult(chairRot,scaleM))))));
        let transformedVertices = transformVertices(vertices, transform);
        updateBuffers(transformedVertices);
        gl.uniform4fv(colorLoc, chair_color_vals);
        gl.drawArrays(gl.LINES, 0, 6);
    }
}

// Get World to NDC matrix
function worldToNDCMatrix() {
    let sx = 2 / (worldMax[0] - worldOrigin[0]);
    let sy = 2 / (worldMax[1] - worldOrigin[1]);
    let scaleM = scale3x3(sx, sy);
    let translateWorld = translate3x3(-worldOrigin[0], -worldOrigin[1]);
    let translateNDC = translate3x3(-1, -1);
    let canvasToWorldMatrix = matMult(translateNDC, scaleM);
    return canvasToWorldMatrix = matMult(canvasToWorldMatrix, translateWorld);
}

// Calculates transformation of vertices
function transformVertices(vertices, transform) {
    let transformed = [];
    for (let vertex of vertices) {
        let v = vec2h(vertex[0], vertex[1]); 
        let transformedV = matVecMult(transform, v);
        transformed.push([transformedV[0], transformedV[1]]);
    }
    return transformed;
}

// Updates buffer
function updateBuffers(vertices) {
    gl.bindBuffer(gl.ARRAY_BUFFER, squareBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(vertices), gl.STATIC_DRAW);
    
    var vPosition = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPosition, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);
}
