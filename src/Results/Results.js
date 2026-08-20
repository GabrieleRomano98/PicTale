import { useNavigate } from 'react-router-dom';
import { Button } from '../MyLib';
import './Results.css';

function Results(props) {
  const { scores } = props;
  const oddRowStyle = { backgroundColor: '#0000001A' };
  const navigate = useNavigate();

  const handleNextTurn = () => {
    props.navigate('/choosing', navigate);
  };

  return (
    <div className="results-page" style={props.style}>
      <div className="results-header">Game Results</div>
      <div className="results-container">
        {scores.map((player, index) => (
          <div className="result-item" key={index} style={index % 2 === 0 ? oddRowStyle : {}}>
            {player.name}: {player.score}
          </div>
        ))}
      </div>
      <Button text="Next turn" color={['var(--green)', 'var(--dark-green)']}
              onClick={handleNextTurn} style={{ marginTop: '20px' }} />
    </div>
  );
}

export default Results;